const messages = []

const mailMode = () => process.env.MAIL_MODE || (process.env.RESEND_API_KEY ? 'resend' : 'log')
const from = () => process.env.EMAIL_FROM || 'no-reply@furqankhan.dev'
const replyTo = () => process.env.EMAIL_REPLY_TO || undefined

const sendEmail = async ({ to, subject, text, html }) => {
    const message = { to, subject, text, html: html || null, sentAt: new Date().toISOString() }

    if (process.env.NODE_ENV === 'test') {
        messages.push(message)
        if (messages.length > 20) messages.shift()
    }

    if (mailMode() === 'log') {
        if (process.env.NODE_ENV !== 'test') {
            process.stdout.write(`[mail:log] ${subject} -> ${to}\n`)
        }
        return { logged: true }
    }

    if (!process.env.RESEND_API_KEY) {
        throw new Error('RESEND_API_KEY is not configured')
    }

    const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            from: from(),
            to: [to],
            subject,
            text,
            ...(html ? { html } : {}),
            ...(replyTo() ? { reply_to: replyTo() } : {})
        })
    })

    if (!response.ok) {
        const detail = await response.text().catch(() => '')
        throw new Error(`Resend email failed (${response.status}): ${detail.slice(0, 200)}`)
    }

    return { sent: true }
}

const lastMessageForTests = () => messages[messages.length - 1] || null

module.exports = { sendEmail, lastMessageForTests }
