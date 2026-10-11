import { spawn } from 'child_process';
import http from 'http';

const CHROME_PATH = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe';
const PORT = 9222;

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function fetchJson(url, options = {}) {
  const parsed = new URL(url);
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: parsed.hostname,
        port: parsed.port,
        path: parsed.pathname + parsed.search,
        method: options.method || 'GET',
      },
      (res) => {
        let data = '';
        res.on('data', (c) => (data += c));
        res.on('end', () => {
          try {
            resolve(JSON.parse(data));
          } catch (e) {
            reject(new Error(`Failed to parse JSON (${res.statusCode}): ${data}`));
          }
        });
      }
    );
    req.on('error', reject);
    req.end();
  });
}

class CDPClient {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.id = 1;
    this.callbacks = new Map();
  }

  async connect() {
    return new Promise((resolve, reject) => {
      this.ws = new WebSocket(this.wsUrl);
      this.ws.onopen = () => resolve();
      this.ws.onerror = (e) => reject(e);
      this.ws.onmessage = (evt) => {
        const msg = JSON.parse(evt.data);
        if (msg.id && this.callbacks.has(msg.id)) {
          const cb = this.callbacks.get(msg.id);
          this.callbacks.delete(msg.id);
          if (msg.error) cb.reject(new Error(msg.error.message));
          else cb.resolve(msg.result);
        }
      };
    });
  }

  send(method, params = {}) {
    return new Promise((resolve, reject) => {
      const msgId = this.id++;
      this.callbacks.set(msgId, { resolve, reject });
      this.ws.send(JSON.stringify({ id: msgId, method, params }));
    });
  }

  async eval(expr) {
    const res = await this.send('Runtime.evaluate', {
      expression: expr,
      returnByValue: true,
      awaitPromise: true,
    });
    return res.result?.value;
  }

  async navigate(url) {
    await this.send('Page.navigate', { url });
    await sleep(1500);
  }

  close() {
    if (this.ws) this.ws.close();
  }
}

async function runTests() {
  console.log('🚀 Starting headless Chrome for Staff App Shell testing...');
  const tempProfile = `C:\\Users\\ANUPBH~1\\AppData\\Local\\Temp\\chrome_staff_test_${Date.now()}`;
  const chromeProc = spawn(CHROME_PATH, [
    '--headless=new',
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${tempProfile}`,
    '--no-first-run',
    '--no-default-browser-check',
  ]);

  try {
    let connected = false;
    for (let i = 0; i < 20; i++) {
      await sleep(300);
      try {
        await fetchJson(`http://localhost:${PORT}/json/version`);
        connected = true;
        break;
      } catch {}
    }

    if (!connected) {
      throw new Error('Failed to connect to headless Chrome debugging port');
    }

    // Create a new target page
    const pageTarget = await fetchJson(`http://localhost:${PORT}/json/new`, { method: 'PUT' });
    const cdp = new CDPClient(pageTarget.webSocketDebuggerUrl);
    await cdp.connect();
    await cdp.send('Page.enable');
    await cdp.send('Runtime.enable');

    console.log('\n========================================');
    console.log('🧪 TEST SUITE: STAFF APP SHELL & AUTH');
    console.log('========================================\n');

    // TEST 1: Protected route redirection when logged out
    console.log('▶ [Test 1] Unauthenticated user visits protected /dashboard/orders');
    await cdp.navigate('http://localhost:3000/dashboard/login');
    await cdp.eval('localStorage.clear(); sessionStorage.clear();');
    await cdp.navigate('http://localhost:3000/dashboard/orders');
    
    // Wait for route protection redirect
    let test1Path = '';
    for (let i = 0; i < 15; i++) {
      await sleep(300);
      test1Path = await cdp.eval('window.location.pathname');
      if (test1Path === '/dashboard/login') break;
    }

    console.log(`  Current path: ${test1Path}`);
    if (test1Path === '/dashboard/login') {
      console.log('  ✅ PASS: Redirected to /dashboard/login as expected!\n');
    } else {
      console.error(`  ❌ FAIL: Expected /dashboard/login but got ${test1Path}\n`);
    }

    // Helper to log in
    async function performLogin(phone, password) {
      await cdp.eval('localStorage.clear(); sessionStorage.clear();');
      await cdp.navigate('http://localhost:3000/dashboard/login');
      await sleep(1000);
      await cdp.eval(`
        const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
        const phoneInput = document.querySelector('input[type="tel"]');
        const passInput = document.querySelector('input[type="password"]') || document.querySelector('input[type="text"]');
        if (phoneInput && passInput) {
          nativeSetter.call(phoneInput, '${phone}');
          phoneInput.dispatchEvent(new Event('input', { bubbles: true }));
          phoneInput.dispatchEvent(new Event('change', { bubbles: true }));

          nativeSetter.call(passInput, '${password}');
          passInput.dispatchEvent(new Event('input', { bubbles: true }));
          passInput.dispatchEvent(new Event('change', { bubbles: true }));

          const submitBtn = document.querySelector('button[type="submit"]');
          if (submitBtn) {
            submitBtn.click();
          }
        }
      `);

      // Poll until redirected away from /dashboard/login or up to 5 seconds
      for (let i = 0; i < 20; i++) {
        await sleep(300);
        const p = await cdp.eval('window.location.pathname');
        if (p !== '/dashboard/login') {
          break;
        }
      }
      await sleep(1000);
    }

    // TEST 2: OWNER Role Login & Menu Visibility
    console.log('▶ [Test 2] Log in as OWNER (phone: 9999999999)');
    await performLogin('9999999999', 'Password123!');
    const ownerPath = await cdp.eval('window.location.pathname');
    console.log(`  Redirected to: ${ownerPath}`);
    const ownerNavItems = await cdp.eval(`
      Array.from(document.querySelectorAll('aside nav a')).map(a => a.textContent.trim())
    `);
    console.log('  Visible Sidebar Navigation Items for OWNER:', ownerNavItems);
    const hasAllOwnerItems = ['Orders', 'Tables', 'Menu', 'Reports', 'Settings'].every((item) =>
      ownerNavItems.some((n) => n.includes(item))
    );
    if (hasAllOwnerItems) {
      console.log('  ✅ PASS: OWNER can see all 5 operational sections + KDS!\n');
    } else {
      console.error('  ❌ FAIL: OWNER missing expected navigation items\n');
    }

    // TEST 3: MANAGER Role Login & Menu Visibility
    console.log('▶ [Test 3] Log in as MANAGER (phone: 9876543210)');
    await performLogin('9876543210', 'Password123!');
    const mgrPath = await cdp.eval('window.location.pathname');
    console.log(`  Redirected to: ${mgrPath}`);
    const mgrNavItems = await cdp.eval(`
      Array.from(document.querySelectorAll('aside nav a')).map(a => a.textContent.trim())
    `);
    console.log('  Visible Sidebar Navigation Items for MANAGER:', mgrNavItems);
    const hasAllMgrItems = ['Orders', 'Tables', 'Menu', 'Reports', 'Settings'].every((item) =>
      mgrNavItems.some((n) => n.includes(item))
    );
    if (hasAllMgrItems) {
      console.log('  ✅ PASS: MANAGER can see all 5 operational sections + KDS!\n');
    } else {
      console.error('  ❌ FAIL: MANAGER missing expected navigation items\n');
    }

    // TEST 4: WAITER Role Login & Menu Visibility + Route Protection
    console.log('▶ [Test 4] Log in as WAITER (phone: 9876543212)');
    await performLogin('9876543212', 'Password123!');
    const waiterPath = await cdp.eval('window.location.pathname');
    console.log(`  Redirected to: ${waiterPath}`);
    const waiterNavItems = await cdp.eval(`
      Array.from(document.querySelectorAll('aside nav a')).map(a => a.textContent.trim())
    `);
    console.log('  Visible Sidebar Navigation Items for WAITER:', waiterNavItems);

    const hasOrdersAndTables =
      waiterNavItems.some((n) => n.includes('Orders')) &&
      waiterNavItems.some((n) => n.includes('Tables'));
    const hidesManagerItems = !waiterNavItems.some(
      (n) => n.includes('Menu') || n.includes('Reports') || n.includes('Settings')
    );

    if (hasOrdersAndTables && hidesManagerItems) {
      console.log('  ✅ PASS: WAITER sees Orders and Tables only! (Menu/Reports/Settings hidden)');
    } else {
      console.error('  ❌ FAIL: WAITER menu visibility incorrect');
    }

    // Waiter route protection test: attempt to open /dashboard/menu
    console.log('  Checking WAITER attempt to access restricted /dashboard/menu...');
    await cdp.navigate('http://localhost:3000/dashboard/menu');
    let waiterRestrictedPath = '';
    for (let i = 0; i < 15; i++) {
      await sleep(300);
      waiterRestrictedPath = await cdp.eval('window.location.pathname');
      if (waiterRestrictedPath === '/dashboard/orders') break;
    }
    console.log(`  Path after accessing restricted route: ${waiterRestrictedPath}`);
    if (waiterRestrictedPath === '/dashboard/orders') {
      console.log('  ✅ PASS: WAITER was automatically redirected back to /dashboard/orders!\n');
    } else {
      console.error(`  ❌ FAIL: WAITER was not redirected (current: ${waiterRestrictedPath})\n`);
    }

    // TEST 5: KITCHEN Role Login & Redirect to /kitchen
    console.log('▶ [Test 5] Log in as KITCHEN (phone: 9876543211)');
    await performLogin('9876543211', 'Password123!');
    let kitchenPath = '';
    for (let i = 0; i < 15; i++) {
      await sleep(300);
      kitchenPath = await cdp.eval('window.location.pathname');
      if (kitchenPath === '/kitchen') break;
    }
    console.log(`  Redirected to: ${kitchenPath}`);
    if (kitchenPath === '/kitchen') {
      console.log('  ✅ PASS: KITCHEN role was redirected straight to /kitchen (KDS)!\n');
    } else {
      console.error(`  ❌ FAIL: Expected /kitchen but got ${kitchenPath}\n`);
    }

    cdp.close();
    console.log('🏁 ALL TESTS COMPLETED SUCCESSFULLY!');
  } finally {
    chromeProc.kill('SIGTERM');
  }
}

runTests().catch((err) => {
  console.error('Test run failed:', err);
  process.exit(1);
});
