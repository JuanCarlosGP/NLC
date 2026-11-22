const path = require("path");
const http = require("http");
const { getDefaultConfig } = require("expo/metro-config");

const config = getDefaultConfig(__dirname);
config.resolver.assetExts.push("wasm");
const prevBlock = config.resolver.blockList;
const prevList = Array.isArray(prevBlock) ? prevBlock.flat() : prevBlock ? [prevBlock] : [];
const flags = prevList.find((item) => item instanceof RegExp)?.flags ?? "";
config.resolver.blockList = [...prevList, new RegExp("[\\\\/]tui[\\\\/]", flags),
  // Private integration configuration and server modules never enter Expo bundles.
  /[/\\]\.env\.integrations\.[^/\\]+$/, /[/\\]\.secrets[/\\]/, /[/\\]scripts[/\\]integrations[/\\]/];

const backoffFile = path.resolve(__dirname, "node_modules/@ide/backoff/build/backoff.js");
config.resolver.resolveRequest = (context, moduleName, platform) => {
  if (moduleName === "@ide/backoff") {
    return { type: "sourceFile", filePath: backoffFile };
  }
  return context.resolveRequest(context, moduleName, platform);
};

const previousMiddleware = config.server.enhanceMiddleware;
config.server.enhanceMiddleware = (middleware, server) => {
  const enhanced = previousMiddleware ? previousMiddleware(middleware, server) : middleware;
  return (req, res, next) => {
    // expo-sqlite's worker needs SharedArrayBuffer on localhost.
    if (process.env.EXPO_PUBLIC_NLC_DEMO === "1") {
      res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
      res.setHeader("Cross-Origin-Embedder-Policy", "credentialless");
    }

    const phoneTarget =
      process.env.NLC_PHONE_REMOTE ||
      (process.env.EXPO_PUBLIC_NLC_WEB_REMOTE === "1" ? "http://192.168.1.45:7682" : null);

    if (phoneTarget && req.url && req.url.startsWith("/api/")) {
      try {
        const target = new URL(phoneTarget);

        const forward = (body) => {
          const headers = { ...req.headers };
          headers["host"] = target.host;
          if (headers["origin"]) headers["origin"] = "http://" + target.host;
          if (headers["referer"]) headers["referer"] = "http://" + target.host + "/";
          if (headers["sec-fetch-site"]) headers["sec-fetch-site"] = "same-origin";
          if (body) {
            headers["content-length"] = Buffer.byteLength(body);
          } else if (req.method === "GET" || req.method === "HEAD") {
            delete headers["content-length"];
          }
          const options = {
            hostname: target.hostname,
            port: target.port || 7682,
            path: req.url,
            method: req.method,
            headers,
          };
          const proxyReq = http.request(options, (proxyRes) => {
            res.writeHead(proxyRes.statusCode, proxyRes.headers);
            proxyRes.pipe(res);
          });
          proxyReq.on("error", (err) => {
            if (!res.headersSent) {
              res.writeHead(502, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ error: "phone_unavailable", message: err.message }));
            }
          });
          if (body && body.length > 0) {
            proxyReq.write(body);
          }
          proxyReq.end();
        };

        if (req.method === "GET" || req.method === "HEAD") {
          forward(null);
        } else if (req.body) {
          const b = typeof req.body === "string" ? Buffer.from(req.body) : Buffer.isBuffer(req.body) ? req.body : Buffer.from(JSON.stringify(req.body));
          forward(b);
        } else if (req.readableEnded) {
          forward(null);
        } else {
          const chunks = [];
          req.on("data", (c) => chunks.push(c));
          req.on("end", () => {
            forward(chunks.length ? Buffer.concat(chunks) : null);
          });
          req.on("error", (err) => {
            if (!res.headersSent) {
              res.writeHead(400, { "Content-Type": "application/json" });
              res.end(JSON.stringify({ error: "read_error", message: err.message }));
            }
          });
          req.resume();
        }
        return;
      } catch (err) {
        if (!res.headersSent) {
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "proxy_error", message: String(err) }));
        }
        return;
      }
    }

    return enhanced(req, res, next);
  };
};

module.exports = config;
