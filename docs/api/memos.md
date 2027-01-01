## メモ一覧取得

`GET /api/memos`

### リクエスト

なし

### レスポンス

200：メモの一覧（新しい順）

| 項目 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| [].id | uuid | ○ |  |
| [].body | string | ○ |  |
| [].done | boolean | ○ |  |
| [].createdAt | date-time | ○ |  |

### エラー

なし

## メモ追加

`POST /api/memos`

### リクエスト

body

| 項目 | 型 | 必須 | バリデーション | 説明 |
| --- | --- | --- | --- | --- |
| body | string | ○ | 1〜200文字 |  |

### レスポンス

201：追加したメモ

| 項目 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | uuid | ○ |  |
| body | string | ○ |  |
| done | boolean | ○ |  |
| createdAt | date-time | ○ |  |

### エラー

| ステータス | 条件 | 内容 |
| --- | --- | --- |
| 400 | 入力の誤り | `{ message: string }` |

## メモ完了状態変更

`PATCH /api/memos/{id}`

### リクエスト

path

| 項目 | 型 | 必須 | バリデーション | 説明 |
| --- | --- | --- | --- | --- |
| id | uuid | ○ |  |  |

body

| 項目 | 型 | 必須 | バリデーション | 説明 |
| --- | --- | --- | --- | --- |
| done | boolean | ○ |  |  |

### レスポンス

200：変更したメモ

| 項目 | 型 | 必須 | 説明 |
| --- | --- | --- | --- |
| id | uuid | ○ |  |
| body | string | ○ |  |
| done | boolean | ○ |  |
| createdAt | date-time | ○ |  |

### エラー

| ステータス | 条件 | 内容 |
| --- | --- | --- |
| 400 | 入力の誤り | `{ message: string }` |
| 404 | メモが存在しない | `{ message: string }` |
