import { createServer, type Server } from "node:http";
import { greet } from "./greet.ts";

const EMPTY_NAME_MESSAGE = "名前を入力してください";

const PAGE = `<!doctype html>
<html lang="ja">
<head>
<meta charset="utf-8">
<title>挨拶を作る</title>
</head>
<body>
<form id="form">
<label>名前 <input id="name" name="name" type="text"></label>
<label><input id="upper" name="upper" type="checkbox"> 大文字にする</label>
<button type="submit">挨拶を作る</button>
</form>
<p id="result" role="status"></p>
<script>
const form = document.getElementById("form");
const result = document.getElementById("result");
form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const params = new URLSearchParams({
    name: form.elements.name.value,
    upper: String(form.elements.upper.checked),
  });
  const response = await fetch("/greet?" + params);
  result.textContent = await response.text();
});
</script>
</body>
</html>
`;

export function createApp(): Server {
  return createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://127.0.0.1");
    if (req.method === "GET" && url.pathname === "/") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      res.end(PAGE);
      return;
    }
    if (req.method === "GET" && url.pathname === "/greet") {
      const name = url.searchParams.get("name") ?? "";
      const upper = url.searchParams.get("upper") === "true";
      const text =
        name.trim() === "" ? EMPTY_NAME_MESSAGE : greet(name, undefined, upper);
      res.writeHead(200, { "content-type": "text/plain; charset=utf-8" });
      res.end(text);
      return;
    }
    res.writeHead(404, { "content-type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  });
}
