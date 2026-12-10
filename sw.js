"use strict";
/* Now共有 Service Worker
   - アプリのシェル（同一オリジンの静的ファイル）だけをキャッシュする
   - Supabase など別オリジンへのリクエストは一切キャッシュせず素通し（network only） */
var CACHE_NAME = "nowshare-shell-v1";
var SHELL_FILES = [
  "./",
  "./index.html",
  "./manifest.webmanifest"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(SHELL_FILES);
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key !== CACHE_NAME) return caches.delete(key);
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener("fetch", function (event) {
  var url = new URL(event.request.url);
  /* 別オリジン（Supabase API / CDN / 画像など）はキャッシュしない */
  if (url.origin !== self.location.origin) return;
  if (event.request.method !== "GET") return;
  /* 同一オリジンは network-first：最新を取りに行き、失敗したらキャッシュを返す */
  event.respondWith(
    fetch(event.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE_NAME).then(function (cache) {
        cache.put(event.request, copy);
      });
      return res;
    }).catch(function () {
      return caches.match(event.request, { ignoreSearch: true }).then(function (cached) {
        if (cached) return cached;
        if (event.request.mode === "navigate") return caches.match("./index.html");
        return Response.error();
      });
    })
  );
});
