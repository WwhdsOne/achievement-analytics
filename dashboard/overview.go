package main

import (
	"context"
	"net/http"
	"sync"
	"time"
)

// 所有聚合来自当前源表：一个语句得到一致的统计快照，不写库、不改结构。
// 游戏来源表均以 appid 为主键且外键指向 games，左连接后数各表的非空主键即为实际行数。
// 标签按游戏和标签分别分组，关系行数只取游戏分组，避免重复统计。
const sqlOverview = `WITH ach AS (
 SELECT appid, count(*) AS n,
 count(*) FILTER (WHERE percent < 1) AS rare,
 count(*) FILTER (WHERE percent >= 50) AS common
 FROM achievements GROUP BY appid
), ach_stats AS (
 SELECT coalesce(sum(n),0)::bigint AS achievements, count(*) AS games,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY n)::float8 AS median,
 count(*) FILTER (WHERE n >= 1000) AS thousand,
 coalesce(sum(rare),0)::bigint AS rare, coalesce(sum(common),0)::bigint AS common
 FROM ach
), catalog AS (
 SELECT g.appid, s.appid AS spy_id, ss.appid AS search_id, d.appid AS details_id, d.is_free,
 CASE WHEN s.positive IS NOT NULL AND s.negative IS NOT NULL
 THEN s.positive::bigint+s.negative ELSE ss.review_count::bigint END AS n
 FROM games g LEFT JOIN steamspy_games s USING(appid)
 LEFT JOIN store_search_games ss USING(appid)
 LEFT JOIN steam_appdetails d USING(appid)
), game_stats AS (
 SELECT count(*) AS games, count(spy_id) AS steamspy, count(search_id) AS store_search,
 count(details_id) AS appdetails, count(*) FILTER (WHERE is_free) AS free,
 count(*) FILTER (WHERE NOT is_free) AS paid, count(*) FILTER (WHERE is_free IS NULL) AS unknown
 FROM catalog
), ranked AS (
 SELECT n, row_number() OVER (ORDER BY n DESC, appid) AS pos, count(*) OVER () AS total
 FROM catalog WHERE n >= 0
), tag_groups AS (
 SELECT appid, tag, count(*) AS n, count(*) FILTER (WHERE source='steamspy') AS spy
 FROM game_tags GROUP BY GROUPING SETS ((appid), (tag))
), tags AS (
 SELECT coalesce(sum(n) FILTER (WHERE appid IS NOT NULL),0)::bigint AS game_tags,
 coalesce(sum(spy) FILTER (WHERE appid IS NOT NULL),0)::bigint AS relations,
 count(appid) FILTER (WHERE spy > 0) AS games, count(tag) FILTER (WHERE spy > 0) AS distinct_tags
 FROM tag_groups
), review_stats AS (
 SELECT count(*) AS games, coalesce(sum(n),0)::bigint AS total,
 percentile_cont(0.5) WITHIN GROUP (ORDER BY n)::float8 AS median,
 count(*) FILTER (WHERE pos <= (total+99)/100) AS top_games,
 coalesce(sum(n) FILTER (WHERE pos <= (total+99)/100),0)::bigint AS top_reviews,
 count(*) FILTER (WHERE n = 0) AS zero,
 count(*) FILTER (WHERE n BETWEEN 1 AND 99) AS under_100,
 count(*) FILTER (WHERE n BETWEEN 100 AND 999) AS under_1000,
 count(*) FILTER (WHERE n BETWEEN 1000 AND 9999) AS under_10000,
 count(*) FILTER (WHERE n >= 10000) AS over_10000
 FROM ranked
)
SELECT g.games, a.achievements, a.games, a.median, a.thousand, a.rare, a.common,
 t.relations, t.games, t.distinct_tags, t.game_tags, g.store_search, g.appdetails, g.steamspy,
 (SELECT count(*) FROM rawg_games), (SELECT count(*) FROM fetch_tasks), (SELECT count(*) FROM ingest_log),
 r.games, r.total, r.median, r.top_games, r.top_reviews,
 r.zero, r.under_100, r.under_1000, r.under_10000, r.over_10000,
 g.free, g.paid, g.unknown
FROM game_stats g CROSS JOIN ach_stats a CROSS JOIN tags t CROSS JOIN review_stats r`

type overviewCounts struct {
	Games              int64    `json:"games"`
	Achievements       int64    `json:"achievements"`
	GamesWithAch       int64    `json:"games_with_achievements"`
	MedianAch          *float64 `json:"median_achievements"`
	ThousandAchGames   int64    `json:"thousand_achievement_games"`
	RareAchievements   int64    `json:"rare_achievements"`
	CommonAchievements int64    `json:"common_achievements"`
	TagRelations       int64    `json:"tag_relations"`
	GamesWithTags      int64    `json:"games_with_tags"`
	DistinctTags       int64    `json:"distinct_tags"`
	GameTags           int64    `json:"game_tags"`
	StoreSearchGames   int64    `json:"store_search_games"`
	SteamAppdetails    int64    `json:"steam_appdetails"`
	SteamspyGames      int64    `json:"steamspy_games"`
	RawgGames          int64    `json:"rawg_games"`
	FetchTasks         int64    `json:"fetch_tasks"`
	IngestLog          int64    `json:"ingest_log"`
}

type overviewReviews struct {
	Games      int64    `json:"games"`
	Total      int64    `json:"total"`
	Median     *float64 `json:"median"`
	TopGames   int64    `json:"top_games"`
	TopReviews int64    `json:"top_reviews"`
	Zero       int64    `json:"zero"`
	Under100   int64    `json:"one_to_99"`
	Under1000  int64    `json:"hundred_to_999"`
	Under10000 int64    `json:"thousand_to_9999"`
	Over10000  int64    `json:"ten_thousand_plus"`
}

type overviewPayments struct {
	Free    int64 `json:"free"`
	Paid    int64 `json:"paid"`
	Unknown int64 `json:"unknown"`
}

type overviewResponse struct {
	Counts      overviewCounts   `json:"counts"`
	Reviews     overviewReviews  `json:"reviews"`
	Payments    overviewPayments `json:"payments"`
	GeneratedAt string           `json:"generated_at"`
}

// 总览缓存只有一个条目，合并冷启动请求；不会增加数据库连接池上限。
var overviewCache = struct {
	sync.Mutex
	Data  *overviewResponse
	Until time.Time
}{}

// overview 聚合当前库并缓存五分钟；所有空中位数保留为 null。
func (a *api) overview(ctx context.Context) (*overviewResponse, error) {
	overviewCache.Lock()
	defer overviewCache.Unlock()
	if overviewCache.Data != nil && time.Now().Before(overviewCache.Until) {
		return overviewCache.Data, nil
	}
	resp := &overviewResponse{}
	c, r, p := &resp.Counts, &resp.Reviews, &resp.Payments
	err := a.pool.QueryRow(ctx, sqlOverview).Scan(
		&c.Games, &c.Achievements, &c.GamesWithAch, &c.MedianAch, &c.ThousandAchGames,
		&c.RareAchievements, &c.CommonAchievements, &c.TagRelations, &c.GamesWithTags, &c.DistinctTags,
		&c.GameTags, &c.StoreSearchGames, &c.SteamAppdetails, &c.SteamspyGames,
		&c.RawgGames, &c.FetchTasks, &c.IngestLog,
		&r.Games, &r.Total, &r.Median, &r.TopGames, &r.TopReviews,
		&r.Zero, &r.Under100, &r.Under1000, &r.Under10000, &r.Over10000,
		&p.Free, &p.Paid, &p.Unknown,
	)
	if err != nil {
		return nil, err
	}
	resp.GeneratedAt = isoTime(time.Now().UTC())
	overviewCache.Data, overviewCache.Until = resp, time.Now().Add(5*time.Minute)
	return resp, nil
}

// handleOverview 提供只读的数据全景，不触发抓取或任何建模实验。
func (a *api) handleOverview(w http.ResponseWriter, r *http.Request) {
	ctx, cancel := context.WithTimeout(r.Context(), 15*time.Second)
	defer cancel()
	resp, err := a.overview(ctx)
	if err != nil {
		fail(w, err)
		return
	}
	writeJSON(w, r, resp)
}
