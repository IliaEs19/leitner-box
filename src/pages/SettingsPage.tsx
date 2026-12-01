import { DataTransferPanel } from '../components/DataTransferPanel'
import { useAppStore } from '../state/storeContext'

export default function SettingsPage() {
  const { data, dispatch } = useAppStore()

  return (
    <div className="page">
      <h1 className="page__title">تنظیمات</h1>

      <section className="panel">
        <h2 className="panel__title">زمان‌بندی مرور</h2>
        <label className="switch">
          <input
            type="checkbox"
            checked={data.settings.testMode}
            onChange={(event) => dispatch({ type: 'settings/update', settings: { testMode: event.target.checked } })}
          />
          <span>حالت آزمایشی: فاصله‌های مرور به جای روز بر حسب دقیقه حساب شوند</span>
        </label>
        <p className="muted">
          فاصله جعبه‌های ۱ تا ۵ به ترتیب ۱، ۲، ۴، ۸ و ۱۶ است. تغییر این گزینه فقط روی پاسخ‌های بعدی اثر دارد و زمان
          مرورِ ثبت‌شده کارت‌ها را عوض نمی‌کند.
        </p>
      </section>

      <DataTransferPanel />
    </div>
  )
}
