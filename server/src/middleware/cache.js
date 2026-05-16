const cache = new Map();

const DEFAULT_TTL = 60000;

const cacheMiddleware = (ttl = DEFAULT_TTL) => (req, res, next) => {
    if (req.method !== 'GET') {
        return next();
    }

    const key = req.originalUrl || req.url;

    const cached = cache.get(key);
    if (cached && Date.now() - cached.timestamp < ttl) {
        res.setHeader('X-Cache', 'HIT');
        return res.status(cached.statusCode).json(cached.data);
    }

    const originalJson = res.json.bind(res);
    res.json = (data) => {
        if (res.statusCode >= 200 && res.statusCode < 400) {
            cache.set(key, {
                data,
                statusCode: res.statusCode,
                timestamp: Date.now()
            });
        }
        return originalJson(data);
    };

    res.setHeader('X-Cache', 'MISS');
    next();
};

const clearCache = (pattern) => {
    if (pattern) {
        for (const key of cache.keys()) {
            if (key.includes(pattern)) {
                cache.delete(key);
            }
        }
    } else {
        cache.clear();
    }
};

setInterval(() => {
    const now = Date.now();
    for (const [key, value] of cache.entries()) {
        if (now - value.timestamp > DEFAULT_TTL) {
            cache.delete(key);
        }
    }
}, 5 * 60 * 1000);

module.exports = { cacheMiddleware, clearCache };
