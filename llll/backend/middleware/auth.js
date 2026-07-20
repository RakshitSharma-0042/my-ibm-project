import jwt from 'jsonwebtoken';

export const protect = async (req, res, next) => {
    let accessKey;
    if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
        accessKey = req.headers.authorization.split(' ')[1];
    }
    
    if (!accessKey) {
        return res.status(401).json({ success: false, error: 'Unauthorized: Security token absent.' });
    }

    try {
        const decodedPayload = jwt.verify(accessKey, process.env.JWT_SECRET || 'FALLBACK_SECRET_KEY_2026');
        req.user = decodedPayload;
        next();
    } catch (error) {
        return res.status(401).json({ success: false, error: 'Unauthorized: Signature validation failed.' });
    }
};

export const adminOnly = (req, res, next) => {
    if (req.user && req.user.role === 'admin') {
        next();
    } else {
        res.status(403).json({ success: false, error: 'Access denied: Resource locked to Administrators.' });
    }
};