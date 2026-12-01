import { Suspense } from 'react'
import { NavLink, Outlet } from 'react-router-dom'
import type { StorageIssue } from '../storage/storage'
import { useAppStore } from '../state/storeContext'
import { Notice } from './Notice'

const ISSUE_TEXT: Record<StorageIssue, string> = {
  'decks-invalid': 'بخشی از اطلاعات مجموعه‌ها خراب بود و کنار گذاشته شد.',
  'cards-invalid': 'اطلاعات کارت‌ها قابل خواندن نبود و نادیده گرفته شد.',
  'cards-repaired': 'جعبه یا زمان مرور چند کارت نامعتبر بود؛ این کارت‌ها به جعبه ۱ برگشتند.',
  'cards-dropped': 'چند کارت ناقص پیدا شد و حذف شد.',
  'cards-recovered': 'مجموعه چند کارت پیدا نشد؛ این کارت‌ها به مجموعه «کارت‌های بازیابی‌شده» منتقل شدند.',
  'settings-invalid': 'تنظیمات خراب بود و به حالت پیش‌فرض برگشت.',
  'session-invalid': 'جلسه نیمه‌تمام ذخیره‌شده معتبر نبود و کنار گذاشته شد.',
  'storage-unavailable': 'مرورگر اجازه دسترسی به LocalStorage را نمی‌دهد؛ تغییرات ذخیره نمی‌شوند.',
}

const NAV_ITEMS = [
  { to: '/', label: 'مجموعه‌ها', end: true },
  { to: '/cards', label: 'همه کارت‌ها', end: false },
  { to: '/study', label: 'جلسه مطالعه', end: false },
  { to: '/settings', label: 'تنظیمات', end: false },
]

export function Layout() {
  const { data, storageIssues, dismissStorageIssues, saveFailed } = useAppStore()

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header__inner">
          <NavLink to="/" className="brand">
            <span className="brand__mark" aria-hidden="true" />
            جعبه لایتنر
          </NavLink>
          <nav aria-label="ناوبری اصلی">
            <ul className="nav">
              {NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <NavLink
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => (isActive ? 'nav__link nav__link--active' : 'nav__link')}
                  >
                    {item.label}
                    {item.to === '/study' && data.session && (
                      <span className="nav__dot" title="یک جلسه نیمه‌تمام دارید" />
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main className="app-main">
        {storageIssues.length > 0 && (
          <Notice tone="error" onDismiss={dismissStorageIssues}>
            <p>داده ذخیره‌شده مشکل داشت و برنامه آن را اصلاح کرد:</p>
            <ul>
              {storageIssues.map((issue) => (
                <li key={issue}>{ISSUE_TEXT[issue]}</li>
              ))}
            </ul>
          </Notice>
        )}
        {saveFailed && (
          <Notice tone="error">ذخیره در LocalStorage انجام نشد. ممکن است فضای مرورگر پر باشد.</Notice>
        )}
        <Suspense fallback={<p className="loading">در حال بارگذاری…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  )
}
