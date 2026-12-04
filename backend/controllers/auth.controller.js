const userModel = require('../models/user.model')
const blacklistModel = require('../models/blacklist.model')
const moodEntryModel = require('../models/moodEntry.model')
const mailService = require('../services/mail.service')

const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")
const crypto = require("crypto")

const DEMO_EMAIL = 'demo@moodmusic.local'
const DEMO_DISPLAY_NAME = 'MoodMusic Demo'
const PASSWORD_MIN_LENGTH = 8
const PASSWORD_MAX_LENGTH = 72
const frontendUrl = (process.env.FRONTEND_URL || 'http://localhost:5173').replace(/\/+$/, '')
const tokenHash = (token) => crypto.createHash('sha256').update(String(token)).digest('hex')
const newToken = () => crypto.randomBytes(32).toString('base64url')
const verificationTtlMs = () => Number(process.env.VERIFY_TOKEN_TTL_MINUTES || 60) * 60 * 1000
const resetTtlMs = () => Number(process.env.RESET_TOKEN_TTL_MINUTES || 30) * 60 * 1000
const sessionCookieOptions = () => ({
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production'
})

const getJoinedAt = (user) => {
    if (user.createdAt) return user.createdAt

    return typeof user._id?.getTimestamp === 'function'
        ? user._id.getTimestamp()
        : null
}

const toPublicUser = (user) => ({
    id: user._id,
    username: user.username,
    displayName: user.displayName || user.username,
    email: user.email,
    verified: Boolean(user.verified),
    joinedAt: getJoinedAt(user)
})

const issueSession = (res, user) => {
    const token = jwt.sign({
        id: user._id,
        email: user.email,
        username: user.username,
        tokenVersion: user.tokenVersion ?? 0
    }, process.env.JWT_SECRET, {
        expiresIn: '1d'
    })

    res.cookie('token', token, sessionCookieOptions())
}

const isNonEmptyString = (value) => (
    typeof value === 'string' && value.trim().length > 0
)

const sendVerificationEmail = async (user) => {
    const token = newToken()
    user.verificationTokenHash = tokenHash(token)
    user.verificationExpiresAt = new Date(Date.now() + verificationTtlMs())
    await user.save()

    const link = `${frontendUrl}/verify-email?token=${encodeURIComponent(token)}`
    await mailService.sendEmail({
        to: user.email,
        subject: 'Verify your MoodMusic email',
        text: `Welcome to MoodMusic. Verify your email within ${process.env.VERIFY_TOKEN_TTL_MINUTES || 60} minutes: ${link}`,
        html: `<p>Welcome to MoodMusic.</p><p><a href="${link}">Verify your email</a></p>`
    }).catch((error) => {
        console.error('Verification email failed:', error.message)
    })
}

const sendPasswordResetEmail = async (user) => {
    const token = newToken()
    user.passwordResetTokenHash = tokenHash(token)
    user.passwordResetExpiresAt = new Date(Date.now() + resetTtlMs())
    await user.save()

    const link = `${frontendUrl}/reset-password?token=${encodeURIComponent(token)}`
    await mailService.sendEmail({
        to: user.email,
        subject: 'Reset your MoodMusic password',
        text: `Reset your MoodMusic password within ${process.env.RESET_TOKEN_TTL_MINUTES || 30} minutes: ${link}`,
        html: `<p>Reset your MoodMusic password.</p><p><a href="${link}">Choose a new password</a></p>`
    }).catch((error) => {
        console.error('Password reset email failed:', error.message)
    })
}

const registerController = async (req, res) => {
    const {username, email, password} = req.body ?? {}

    if (!isNonEmptyString(username) || !isNonEmptyString(email) || typeof password !== 'string') {
        return res.status(400).json({
            message: "Username, email and password are required."
        })
    }

    if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
        return res.status(400).json({
            message: `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`
        })
    }

    const cleanUsername = username.trim()
    const cleanEmail = email.trim().toLowerCase()

    const userAlreadyExists = await userModel.findOne({
        $or: [
            {username: cleanUsername}, {email: cleanEmail}
        ]
    })

    if(userAlreadyExists){
        return res.status(400).json({
            Message: userAlreadyExists.email === cleanEmail
            ? "Email Already Exist. Please Login Instead"
            : "Username Already Exists. Please Login Instead"
        })
    }

    const hashedPassword = await bcrypt.hash(password, 10)

    const user = await userModel.create({
        username: cleanUsername,
        email: cleanEmail,
        password: hashedPassword
    })

    await sendVerificationEmail(user)

    const token = jwt.sign({
        id: user._id,
        username: user.username,
        tokenVersion: user.tokenVersion ?? 0
    }, process.env.JWT_SECRET, {
        expiresIn: "1d"
    })

    res.cookie('token', token, sessionCookieOptions())

    res.status(201).json({
        message: "User Registered Successfully!",
        user: toPublicUser(user)
    })
}

const loginController = async (req, res) => {
    const {username, email, password} = req.body ?? {}

    if ((!isNonEmptyString(username) && !isNonEmptyString(email)) || typeof password !== 'string') {
        return res.status(400).json({
            message: "Enter your username or email and your password."
        })
    }

    const user = await userModel.findOne({
        $or: [
            ...(isNonEmptyString(username) ? [{username: username.trim()}] : []),
            ...(isNonEmptyString(email) ? [{email: email.trim().toLowerCase()}] : [])
        ]
    }).select("+password")

    if(!user){
        return res.status(401).json({
            message: "Invalid Credentials"
        })
    }

    const isPasswordValid = await bcrypt.compare(password, user.password)
    
    if(!isPasswordValid){
        return res.status(401).json({
            message: "Invalid Credentials"
        })
    }

    if (process.env.REQUIRE_EMAIL_VERIFICATION === 'true' && !user.verified) {
        return res.status(403).json({
            code: 'EMAIL_NOT_VERIFIED',
            message: 'Verify your email before signing in.'
        })
    }

    issueSession(res, user)

    return res.status(200).json({
        message: "user Logged In Successfully",
        user: toPublicUser(user)
    })
}

const demoLoginController = async (req, res) => {
    try {
        let user = await userModel.findOne({ email: DEMO_EMAIL })

        if (!user) {
            // The generated password is discarded immediately. The demo room
            // only opens through this endpoint, never with a credential.
            const randomPassword = crypto.randomBytes(32).toString('base64url')
            const hashedPassword = await bcrypt.hash(randomPassword, 10)

            try {
                user = await userModel.create({
                    username: DEMO_DISPLAY_NAME,
                    displayName: DEMO_DISPLAY_NAME,
                    email: DEMO_EMAIL,
                    password: hashedPassword,
                    verified: true
                })
            } catch (error) {
                if (error?.code !== 11000) throw error

                user = await userModel.findOne({ email: DEMO_EMAIL })
                if (!user) throw error
            }
        }

        issueSession(res, user)

        return res.status(200).json({
            message: 'The demo room is open.',
            user: toPublicUser(user),
            demo: true
        })
    } catch (error) {
        console.error('Demo login error:', error)
        return res.status(500).json({
            message: 'The demo room could not open. Try again in a moment.'
        })
    }
}

const logoutController = async (req, res) => {
  try {
    const token = req.cookies.token
    if (!token) {
      return res.status(400).json({ 
        message: "No active session found" 
        })
    }

    await blacklistModel.updateOne(
      { token },
      { $setOnInsert: { token } },
      { upsert: true }
    )
    res.clearCookie("token")

    return res.status(200).json({ message: "Logout Successfully!" })
  } catch (error) {
    console.error("Logout Error:", error)
    return res.status(500).json({
      message: "Logout failed",
      error: error.message
    })
  }
}

const getMeController = async(req, res) => {
    const user = req.userDoc || await userModel.findById(req.user.id)

    if (!user) {
        return res.status(401).json({
            message: 'Session ended. Please sign in again.'
        })
    }

    const moodEntryCount = await moodEntryModel.countDocuments({ user: user._id })

    res.status(200).json({
        message: "User Fetched Successfully",
        user: {
            ...toPublicUser(user),
            _id: user._id,
            moodEntryCount
        }
    })
}

const changePasswordController = async (req, res) => {
    const { currentPassword, newPassword } = req.body || {}

    if (!isNonEmptyString(currentPassword)) {
        return res.status(400).json({
            message: 'Enter your current password.'
        })
    }

    if (
        typeof newPassword !== 'string' ||
        newPassword.length < PASSWORD_MIN_LENGTH ||
        newPassword.length > PASSWORD_MAX_LENGTH
    ) {
        return res.status(400).json({
            message: 'New password must be 8 to 72 characters.'
        })
    }

    const user = await userModel.findById(req.user.id).select('+password')

    if (!user) {
        return res.status(401).json({
            message: 'Session ended. Please sign in again.'
        })
    }

    if (user.email.toLowerCase() === DEMO_EMAIL) {
        return res.status(403).json({
            message: 'The shared demo account cannot change its password.'
        })
    }

    const isPasswordValid = await bcrypt.compare(currentPassword, user.password)

    if (!isPasswordValid) {
        return res.status(400).json({
            message: 'Current password is incorrect.'
        })
    }

    user.password = await bcrypt.hash(newPassword, 10)
    user.tokenVersion = (user.tokenVersion ?? 0) + 1
    await user.save()

    res.clearCookie('token')

    return res.status(200).json({
        message: 'Password updated. All sessions were signed out.'
    })
}

const exportAccountController = async (req, res) => {
    const user = req.userDoc || await userModel.findById(req.user.id)

    if (!user) {
        return res.status(401).json({
            message: 'Session ended. Please sign in again.'
        })
    }

    const entries = await moodEntryModel
        .find({ user: user._id })
        .sort({ createdAt: 1 })
        .lean()

    const payload = {
        exportedAt: new Date().toISOString(),
        account: toPublicUser(user),
        moodEntryCount: entries.length,
        moodEntries: entries.map((entry) => ({
            id: String(entry._id),
            mood: entry.mood,
            source: entry.source,
            createdAt: entry.createdAt
        }))
    }

    const stamp = new Date().toISOString().slice(0, 10)

    res.setHeader('Content-Type', 'application/json; charset=utf-8')
    res.setHeader('Cache-Control', 'no-store')
    res.setHeader(
        'Content-Disposition',
        `attachment; filename="moodmusic-account-${stamp}.json"`
    )

    return res.status(200).send(JSON.stringify(payload, null, 2))
}

const deleteAccountController = async (req, res) => {
    const { password } = req.body || {}

    if (!isNonEmptyString(password)) {
        return res.status(400).json({
            message: 'Enter your password to delete the account.'
        })
    }

    const user = await userModel.findById(req.user.id).select('+password')

    if (!user) {
        return res.status(401).json({
            message: 'Session ended. Please sign in again.'
        })
    }

    if (user.email.toLowerCase() === DEMO_EMAIL) {
        return res.status(403).json({
            message: 'The demo account cannot be deleted.'
        })
    }

    const isPasswordValid = await bcrypt.compare(password, user.password)

    if (!isPasswordValid) {
        return res.status(401).json({
            message: 'Password is incorrect.'
        })
    }

    const token = req.cookies.token

    await Promise.all([
        moodEntryModel.deleteMany({ user: user._id }),
        blacklistModel.updateOne(
            { token },
            { $setOnInsert: { token } },
            { upsert: true }
        )
    ])

    await userModel.deleteOne({ _id: user._id })

    res.clearCookie('token')

    return res.status(200).json({
        message: 'Account deleted. Your mood journal was removed and the shared track catalog stays.'
    })
}

const verifyEmailController = async (req, res) => {
    const token = typeof req.query.token === 'string'
        ? req.query.token
        : (typeof req.body?.token === 'string' ? req.body.token : '')

    if (!token) {
        return res.status(400).json({ message: 'A verification token is required.' })
    }

    const user = await userModel
        .findOne({
            verificationTokenHash: tokenHash(token),
            verificationExpiresAt: { $gt: new Date() }
        })
        .select('+verificationTokenHash +verificationExpiresAt')

    if (!user) {
        return res.status(400).json({ message: 'This verification link is invalid or expired.' })
    }

    user.verified = true
    user.verificationTokenHash = null
    user.verificationExpiresAt = null
    await user.save()

    return res.status(200).json({ message: 'Email verified. You can sign in.', verified: true })
}

const resendVerificationController = async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    if (!email) return res.status(400).json({ message: 'Email is required.' })

    const user = await userModel.findOne({ email })
    if (user && !user.verified) await sendVerificationEmail(user)

    return res.status(200).json({ message: 'If that account exists, a verification email is on its way.' })
}

const forgotPasswordController = async (req, res) => {
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
    if (!email) return res.status(400).json({ message: 'Email is required.' })

    const user = await userModel.findOne({ email })
    if (user) await sendPasswordResetEmail(user)

    return res.status(200).json({ message: 'If that account exists, a reset email is on its way.' })
}

const resetPasswordController = async (req, res) => {
    const token = typeof req.body?.token === 'string' ? req.body.token : ''
    const password = typeof req.body?.password === 'string' ? req.body.password : ''

    if (!token) return res.status(400).json({ message: 'A reset token is required.' })
    if (password.length < PASSWORD_MIN_LENGTH || password.length > PASSWORD_MAX_LENGTH) {
        return res.status(400).json({
            message: `Password must be between ${PASSWORD_MIN_LENGTH} and ${PASSWORD_MAX_LENGTH} characters.`
        })
    }

    const user = await userModel
        .findOne({
            passwordResetTokenHash: tokenHash(token),
            passwordResetExpiresAt: { $gt: new Date() }
        })
        .select('+password +passwordResetTokenHash +passwordResetExpiresAt')

    if (!user) {
        return res.status(400).json({ message: 'This reset link is invalid or expired.' })
    }

    user.password = await bcrypt.hash(password, 10)
    user.passwordResetTokenHash = null
    user.passwordResetExpiresAt = null
    user.tokenVersion = (user.tokenVersion ?? 0) + 1
    await user.save()

    return res.status(200).json({ message: 'Password reset. Sign in with the new password.' })
}

module.exports = {
    registerController,
    loginController,
    demoLoginController,
    logoutController,
    getMeController,
    changePasswordController,
    exportAccountController,
    deleteAccountController,
    verifyEmailController,
    resendVerificationController,
    forgotPasswordController,
    resetPasswordController
}
