# メモ

| 列 | 型 | NULL | 既定値 | 制約 |
| --- | --- | --- | --- | --- |
| id | uuid |  | gen_random_uuid() | 主キー |
| body | text |  |  |  |
| created_at | timestamp with time zone |  | now() |  |
| done | boolean |  | false |  |

## INDEX

なし
