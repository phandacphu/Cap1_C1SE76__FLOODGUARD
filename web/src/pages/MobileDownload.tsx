import { Link } from 'react-router-dom';
import logo from '../assets/floodguard-logo.png';

const releaseRoot = 'https://github.com/phandacphu/Cap1_C1SE76__FLOODGUARD/releases';
const releaseTag = 'v1.0.0';
const apkUrl = `${releaseRoot}/download/${releaseTag}/FloodGuard-1.0.apk`;

const requirements = [
  { label: 'Phiên bản', value: '1.0' },
  { label: 'Hệ điều hành', value: 'Android 8.0+' },
  { label: 'Dung lượng', value: 'Khoảng 15,46 MiB' },
];

const installSteps = [
  { title: 'Tải tệp APK', detail: 'Mở trang này trên điện thoại Android và chọn Tải ứng dụng Android.' },
  { title: 'Mở tệp tải về', detail: 'Mở FloodGuard-1.0.apk từ thông báo tải xuống hoặc trong thư mục Tệp đã tải xuống.' },
  { title: 'Cài đặt FLOODGUARD', detail: 'Nếu Android yêu cầu, cho phép cài đặt từ ứng dụng đang mở tệp. Chọn Cài đặt, sau đó tắt lại quyền này.' },
];

const focus = 'focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-water';

export function MobileDownload() {
  return (
    <div className="min-h-dvh bg-bg text-text">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 sm:px-8">
          <span className="flex items-center gap-3 font-bold tracking-wide">
            <img src={logo} alt="" className="size-9 rounded-lg object-contain" />
            FLOODGUARD
          </span>
          <Link to="/login" className={`rounded-md px-2 py-2 text-sm font-semibold text-muted hover:text-text ${focus}`}>
            Đăng nhập Web
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-5 py-8 sm:px-8 sm:py-12">
        <section
          aria-labelledby="mobile-title"
          className="grid gap-8 rounded-3xl border border-border bg-card p-6 sm:p-10 lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-center"
        >
          <div>
            <h1 id="mobile-title" className="text-3xl font-bold tracking-tight sm:text-5xl">
              FLOODGUARD cho Android
            </h1>
            <p className="mt-4 max-w-xl text-base leading-relaxed text-muted">
              Theo dõi cảnh báo lũ, gửi SOS và hỗ trợ cứu hộ. Cùng một ứng dụng dành cho người dân
              (Resident) và nhân viên cứu hộ (Rescue Staff).
            </p>
            <a
              href={apkUrl}
              className={`mt-7 inline-flex min-h-12 items-center justify-center rounded-xl bg-water px-5 py-3 font-bold text-bg hover:bg-water/85 ${focus}`}
            >
              Tải ứng dụng Android
            </a>
            <div className="mt-5 flex flex-wrap gap-x-6 gap-y-3 text-sm">
              <a href={`${releaseRoot}/tag/${releaseTag}`} className={`rounded text-water underline underline-offset-4 ${focus}`}>
                Xem GitHub Release
              </a>
              <a href={`${apkUrl}.sha256`} className={`rounded text-water underline underline-offset-4 ${focus}`}>
                Tải tệp SHA-256
              </a>
            </div>
          </div>
          <dl className="divide-y divide-border rounded-2xl border border-border bg-bg/70 px-5">
            {requirements.map(({ label, value }) => (
              <div key={label} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-4">
                <dt className="text-sm text-muted">{label}</dt>
                <dd className="text-sm font-semibold">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <section aria-labelledby="install-title" className="rounded-2xl border border-border bg-card p-6 sm:p-8">
            <h2 id="install-title" className="text-xl font-bold">Cách cài đặt APK</h2>
            <ol className="mt-5 list-decimal space-y-4 pl-6 marker:font-semibold marker:text-water">
              {installSteps.map(({ title, detail }) => (
                <li key={title} className="pl-2">
                  <h3 className="font-semibold">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{detail}</p>
                </li>
              ))}
            </ol>
          </section>

          <aside aria-labelledby="source-title" className="rounded-2xl border border-water/25 bg-water/5 p-6">
            <h2 id="source-title" className="font-bold text-water">Nguồn tải chính thức</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              Chỉ tải APK từ GitHub Releases chính thức của FLOODGUARD. Bạn có thể đối chiếu mã SHA-256
              của tệp APK với tệp kiểm tra trước khi cài đặt.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
