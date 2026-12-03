import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8');
const app = read('../src/App.tsx');
const navigation = read('../src/components/layout/navConfig.ts');
const screen = read('../src/pages/admin/settings/AdminSettingsUiScreen.tsx');
const sidebar = read('../src/components/layout/Sidebar.tsx');
const adminProfile = read('../src/pages/admin/profile/AdminProfile.tsx');
const rescueProfile = read('../src/pages/rescue/profile/RescueProfile.tsx');
const profileContent = read('../src/pages/profile/ProfileContent.tsx');

test('settings keeps its Admin-only route and sidebar entry', () => {
  const adminRoutes = app.split("<Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>")[1]?.split('</Route>')[0];
  assert.ok(adminRoutes?.includes('path="/admin/settings"'));
  assert.match(navigation, /label: "Cài đặt hệ thống", icon: "settings", to: "\/admin\/settings"/);
});

test('settings links from three tabs only to existing Admin routes', () => {
  assert.match(screen, /useState<SettingsTab>\("display"\)/);
  for (const tab of ['display', 'notifications', 'security']) assert.ok(screen.includes(`tab === "${tab}"`));
  for (const path of ['/admin/sos', '/admin/flood-warnings', '/admin/users']) {
    assert.ok(app.includes(`path="${path}"`));
    assert.ok(screen.includes(`to="${path}"`));
  }
  assert.doesNotMatch(screen, /\/admin\/notifications|Nhật ký gửi thông báo/);
  assert.match(screen, /useAuth\(\)/);
});

test('sign-out stays in the Sidebar and Settings has no duplicate action', () => {
  assert.doesNotMatch(screen, /Đăng xuất|logoutRequest|signOut/);
  assert.match(sidebar, /onClick=\{handleLogout\}/);
  assert.match(sidebar, /Đăng xuất/);
  assert.match(sidebar, /logoutRequest\(token\)/);
  assert.match(sidebar, /navigate\("\/login", \{ replace: true \}\)/);
});

test('Admin profile hides routine refresh while preserving retry and the Rescue default', () => {
  assert.match(adminProfile, /onRefresh=\{refresh\}\s+showRefresh=\{false\}/);
  assert.match(rescueProfile, /<ProfileContent[\s\S]*?onRefresh=\{refresh\}/);
  assert.doesNotMatch(rescueProfile, /showRefresh/);
  assert.match(profileContent, /showRefresh = true/);
  assert.match(profileContent, /showRefresh \|\| \(!loading && error\)/);
});

test('settings omits preview controls, simulated switches and fake save', () => {
  assert.match(screen, /preview=\{false\}/);
  assert.match(screen, /Ngôn ngữ hiển thị<\/dt><dd[^>]*>Tiếng Việt/);
  assert.match(screen, /Múi giờ hiển thị<\/dt><dd[^>]*>Việt Nam \(UTC\+7\)/);
  assert.doesNotMatch(screen, /role="switch"|aria-checked|setNotice|setDensity|Khôi phục mặc định|Lưu thay đổi|Giao diện mẫu/);
  assert.doesNotMatch(screen, /fetch\s*\(|axios|firebase|localStorage|sessionStorage/i);
  assert.doesNotMatch(screen, /Chưa kết nối|Chỉ hiển thị mẫu|bản xem trước trang này/);
});
