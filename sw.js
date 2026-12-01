/* 饮料含糖量计算器 - Service Worker
   仅缓存静态资源（页面 / 清单 / 图标），localStorage 数据由页面自己管理。 */

const CACHE_NAME = 'drink-sugar-calculator-v2';

// 预缓存清单：相对路径，便于部署到任意子目录
const PRECACHE_URLS = [
  './index.html',
  './manifest.json',
  './icon.svg',
  './'
];

// 安装：逐个预缓存，单个失败不影响整体安装
self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) {
        return Promise.all(
          PRECACHE_URLS.map(function (url) {
            return cache.add(new Request(url, { cache: 'reload' })).catch(function () {
              return null;
            });
          })
        );
      })
      .then(function () {
        return self.skipWaiting();
      })
  );
});

// 激活：清理旧版本的缓存
self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(
          keys
            .filter(function (key) { return key !== CACHE_NAME; })
            .map(function (key) { return caches.delete(key); })
        );
      })
      .then(function () {
        return self.clients.claim();
      })
  );
});

// 请求：同源 GET 走 cache-first，缓存没有或失败时回退网络
self.addEventListener('fetch', function (event) {
  const request = event.request;

  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch (err) {
    return;
  }
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(request).then(function (cached) {
        if (cached) return cached;

        return fetch(request).then(function (response) {
          // 只缓存成功的同源响应
          if (response && response.ok && response.type === 'basic') {
            cache.put(request, response.clone()).catch(function () {});
          }
          return response;
        }).catch(function () {
          // 离线且未命中缓存：导航请求回退到首页
          if (request.mode === 'navigate') {
            return cache.match('./index.html').then(function (page) {
              return page || Response.error();
            });
          }
          return Response.error();
        });
      });
    })
  );
});
