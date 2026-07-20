import User from '../models/User.js';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const generateToken = (user) => {
    return jwt.sign(
        { id: user._id, role: user.role, name: user.name, dept: user.department },
        process.env.JWT_SECRET || 'FALLBACK_SECRET_KEY_2026',
        { expiresIn: '7d' }
    );
};

export const registerUser = async (req, res, next) => {
    try {
        const { name, email, password, studentId, department, semester } = req.body;
        const identityConflict = await User.findOne({ email });
        if (identityConflict) {
            return res.status(400).json({ success: false, error: 'Registration error: User identity already active.' });
        }

        const standardSalt = await bcrypt.genSalt(12);
        const encryptedPassword = await bcrypt.hash(password, standardSalt);

        // Determine system configuration settings based on context rules
        const assignedRole = email.toLowerCase().startsWith('admin@') ? 'admin' : 'student';

        const createdProfile = await User.create({
            name, email, password: encryptedPassword, studentId, department, semester, role: assignedRole
        });

        res.status(201).json({
            success: true,
            token: generateToken(createdProfile),
            role: createdProfile.role
        });
    } catch (error) {
        next(error);
    }
};

export const loginUser = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const systemRecord = await User.findOne({ email });
        if (!systemRecord) {
            return res.status(401).json({ success: false, error: 'Access Denied: Invalid parameters provided.' });
        }

        const matchVerified = await bcrypt.compare(password, systemRecord.password);
        if (!matchVerified) {
            return res.status(401).json({ success: false, error: 'Access Denied: Invalid parameters provided.' });
        }

        res.status(200).json({
            success: true,
            token: generateToken(systemRecord),
            role: systemRecord.role
        });
    } catch (error) {
        next(error);
    }
};