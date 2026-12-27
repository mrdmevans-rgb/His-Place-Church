// Turning phone notifications on or off for this device. Everything is opt in.
// iPhones and iPads only allow notifications from the His Place app on the home screen
// (iOS 16.4 or newer), so the page explains that first when it's needed.
import { supabase } from './supabase'
import { deviceKind, isStandalone } from './install'

const SW = '/portal-sw.js'

export function pushSupport() {
  if (typeof window === 'undefined') return 'no'
  if (deviceKind() === 'ios' && !isStandalone()) return 'ios-needs-app'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'no'
  return 'yes'
}

async function api(a, body = {}) {
  const { data: { session } } = await supabase.auth.getSession()
  const res = await fetch(`/api/push?a=${a}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token || ''}` },
    body: JSON.stringify(body),
  })
  const out = await res.json().catch(() => ({ error: 'The server did not respond. Try again.' }))
  if (!res.ok) throw new Error(out.error || 'Something went wrong.')
  return out
}

const keyBytes = (b64) => {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(s, (c) => c.charCodeAt(0))
}

// The subscription for this device, if notifications are on here.
export async function currentDevice() {
  if (pushSupport() !== 'yes') return null
  const reg = await navigator.serviceWorker.getRegistration('/portal')
  return reg ? reg.pushManager.getSubscription() : null
}

export async function turnOn() {
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error(permission === 'denied'
    ? 'Notifications are blocked for this site. Allow them in your browser or phone settings, then try again.'
    : 'Notifications were not turned on.')
  let sub
  try {
    const reg = await navigator.serviceWorker.register(SW, { scope: '/portal' })
    await navigator.serviceWorker.ready
    const { key } = await api('key')
    sub = await reg.pushManager.getSubscription()
    if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(key) })
  } catch {
    throw new Error("This browser couldn't turn on notifications. If you're in a private window, try a regular one. On a phone, the His Place app on your home screen works best.")
  }
  await api('subscribe', sub.toJSON())
  return sub
}

export async function turnOff() {
  const sub = await currentDevice()
  if (!sub) return
  try { await api('unsubscribe', { endpoint: sub.endpoint }) } finally { await sub.unsubscribe() }
}

export const sendTest = () => api('test')

// After a Read together reply: let the person who was replied to know, if they chose that.
export function tellReply(id) {
  api('reply', { id }).catch(() => { /* a reminder never blocks posting */ })
}

// After sending a portal message: a phone heads-up for the person, if they turned notifications on.
export function tellMessage(id) {
  api('message', { id }).catch(() => { /* a heads-up never blocks sending */ })
}
