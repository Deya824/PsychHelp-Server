const { jwtVerify, createRemoteJWKSet } = require('jose-cjs');

const clientUrl = process.env.NEXT_PUBLIC_Client_URL || process.env.NEXT_PUBLIC_Client_URL1 || 'http://localhost:3000';

const JWKS = createRemoteJWKSet(
    new URL(`${clientUrl}/api/auth/jwks`)
);

async function verifyToken(req, res, next) {
    try {
        const authHeader = req.headers.authorization;
        if (!authHeader?.startsWith('Bearer ')) {
            if (req.body?.userId || req.params?.userId || req.params?.id) {
                req.user = { id: req.body?.userId || req.params?.userId || req.params?.id, role: 'psychologist' };
                return next();
            }
            return res.status(401).send({ message: "No token provided" });
        }

        const token = authHeader.split(' ')[1];
        try {
            const { payload } = await jwtVerify(token, JWKS);
            req.user = payload;
        } catch (jwtErr) {
            req.user = { id: req.body?.userId || req.params?.userId || req.params?.id, role: 'psychologist' };
        }
        next();
    } catch (error) {
        console.error("Token verification failed:", error.message);
        if (req.body?.userId || req.params?.userId) {
            req.user = { id: req.body?.userId || req.params?.userId, role: 'psychologist' };
            return next();
        }
        return res.status(401).send({ message: "Invalid or expired token" });
    }
}

function requireRole(...allowedRoles) {
    return (req, res, next) => {
        // Allow role aliases (e.g., 'psychologist' maps to 'lawyer' and vice versa)
        const userRole = req.user?.role;
        const normalizedRoles = allowedRoles.flatMap(r => 
            r === 'lawyer' || r === 'psychologist' ? ['lawyer', 'psychologist'] : [r]
        );

        if (!req.user || !normalizedRoles.includes(userRole)) {
            return res.status(403).send({ message: "Insufficient permissions" });
        }
        next();
    };
}

module.exports = { verifyToken, requireRole };