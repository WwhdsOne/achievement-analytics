package main

import (
	"bytes"
	"compress/gzip"
	"crypto/sha256"
	"fmt"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"
	"sync"
	"time"
)

// 动态查询只复用压缩器，不保留结果。BestSpeed 优先缩短推荐 JSON 的发送时间。
var gzipWriters = sync.Pool{New: func() any {
	z, _ := gzip.NewWriterLevel(io.Discard, gzip.BestSpeed)
	return z
}}

func sendJSON(w http.ResponseWriter, r *http.Request, status int, body []byte) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("X-Content-Type-Options", "nosniff")
	w.Header().Add("Vary", "Accept-Encoding")
	if status != http.StatusOK || len(body) < 2048 || !acceptsGzip(r) {
		w.WriteHeader(status)
		_, _ = w.Write(body)
		return
	}
	w.Header().Set("Content-Encoding", "gzip")
	z := gzipWriters.Get().(*gzip.Writer)
	z.Reset(w)
	_, _ = z.Write(body)
	_ = z.Close()
	z.Reset(io.Discard)
	gzipWriters.Put(z)
}

// Range 始终针对原文件。显式的 gzip;q=0 优先于通配符。
func acceptsGzip(r *http.Request) bool {
	if r.Header.Get("Range") != "" {
		return false
	}
	wildcard := false
	for _, line := range r.Header.Values("Accept-Encoding") {
		for token := range strings.SplitSeq(line, ",") {
			name, param, _ := strings.Cut(strings.TrimSpace(token), ";")
			q := 1.0
			if k, value, ok := strings.Cut(param, "="); ok && strings.EqualFold(strings.TrimSpace(k), "q") {
				q, _ = strconv.ParseFloat(strings.TrimSpace(value), 64)
			}
			switch strings.ToLower(strings.TrimSpace(name)) {
			case "gzip":
				return q > 0
			case "*":
				wildcard = q > 0
			}
		}
	}
	return wildcard
}

// 静态资源每种编码单独计算强 ETag，条件请求和 Range 交给标准库处理。
func content(data []byte, compressed bool, modified time.Time) http.HandlerFunc {
	tag := fmt.Sprintf(`"%x"`, sha256.Sum256(data))
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("ETag", tag)
		if compressed {
			w.Header().Set("Content-Encoding", "gzip")
			w.Header().Set("Content-Length", strconv.Itoa(len(data)))
		}
		http.ServeContent(w, r, "", modified, bytes.NewReader(data))
	}
}

func compressedContent(src io.Reader, modified time.Time) (http.HandlerFunc, error) {
	var b bytes.Buffer
	z := gzip.NewWriter(&b)
	if _, err := io.Copy(z, src); err != nil {
		return nil, err
	}
	if err := z.Close(); err != nil {
		return nil, err
	}
	return content(b.Bytes(), true, modified), nil
}

// static 内嵌文件只读取一次，首次请求 gzip 时才生成压缩版本。
func static(name, ctype string) http.HandlerFunc {
	raw, err := frontend.ReadFile(name)
	if err != nil {
		return func(w http.ResponseWriter, r *http.Request) { fail(w, err) }
	}
	plain := content(raw, false, time.Time{})
	compress := len(raw) >= 1024 && (strings.HasPrefix(ctype, "text/") ||
		strings.HasPrefix(ctype, "application/javascript") || strings.HasPrefix(ctype, "image/svg+xml"))
	encoded := sync.OnceValues(func() (http.HandlerFunc, error) {
		return compressedContent(bytes.NewReader(raw), time.Time{})
	})
	cache := "no-cache"
	if strings.HasPrefix(name, "dist/") && !strings.HasSuffix(name, ".html") {
		cache = "public, max-age=31536000, immutable"
	}
	return func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", ctype)
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", cache)
		if compress {
			w.Header().Add("Vary", "Accept-Encoding")
			if acceptsGzip(r) {
				if serve, err := encoded(); err == nil {
					serve(w, r)
					return
				}
			}
		}
		plain(w, r)
	}
}

// frozenFile 每个固定路径只留一份派生结果。content/current 切换版本时，
// 即使文件大小和时间碰巧相同，文件身份变化也会触发重新生成。
type frozenFile struct {
	sync.Mutex
	info  os.FileInfo
	serve http.HandlerFunc
}

func (c *frozenFile) load(file *os.File, info os.FileInfo, prepare func(io.Reader, time.Time) (http.HandlerFunc, error)) (http.HandlerFunc, error) {
	c.Lock()
	defer c.Unlock()
	if c.info != nil && os.SameFile(c.info, info) && c.info.Size() == info.Size() && c.info.ModTime() == info.ModTime() {
		return c.serve, nil
	}
	serve, err := prepare(file, info.ModTime())
	if err == nil {
		c.info, c.serve = info, serve
	}
	return serve, err
}

// frozenPage 只缓存两张大型研究页的压缩结果，原版继续直接从磁盘发送。
func frozenPage(path string) http.HandlerFunc {
	var cache frozenFile
	return func(w http.ResponseWriter, r *http.Request) {
		file, err := os.Open(path)
		if err != nil {
			writeError(w, http.StatusNotFound, "not found")
			return
		}
		defer file.Close()
		info, err := file.Stat()
		if err != nil || !info.Mode().IsRegular() {
			writeError(w, http.StatusNotFound, "not found")
			return
		}
		w.Header().Set("Content-Type", "text/html; charset=utf-8")
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("Cache-Control", "no-cache")
		w.Header().Add("Vary", "Accept-Encoding")
		if acceptsGzip(r) {
			serve, err := cache.load(file, info, compressedContent)
			if err != nil {
				fail(w, err)
				return
			}
			serve(w, r)
			return
		}
		http.ServeContent(w, r, info.Name(), info.ModTime(), file)
	}
}
