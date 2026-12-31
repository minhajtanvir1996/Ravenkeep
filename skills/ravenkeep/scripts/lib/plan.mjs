// Works out what the project is made of, which hunters it needs, and where each one should start reading.
// Hints are starting points, never findings: a pattern match says "look here", a hunter decides.
import path from 'node:path';
import { readText } from './files.mjs';

// Every web, mobile or server project gets these. The others join when the code shows a reason.
export const HUNTERS = {
  identity: { title: 'Identity hunter', always: true },
  access: { title: 'Access hunter', always: true },
  injection: { title: 'Injection hunter', always: true },
  boundary: { title: 'Boundary hunter', always: true },
  secrets: { title: 'Secrets hunter', always: true },
  logic: { title: 'Logic hunter', always: true },
  supply: { title: 'Supply hunter', always: true },
  browser: { title: 'Browser hunter', signal: 'web pages, templates or an HTTP server' },
  ai: { title: 'AI hunter', signal: 'calls to a language model or agent tools' },
  client: { title: 'Client app hunter', signal: 'a mobile or desktop app' },
};

const HINTS = {
  identity: [
    ['login, sign-up or reset code', /\b(login|signin|sign_in|signup|register|forgot|reset)[_-]?(password|user|token|link)?\b\s*[('"=:]/i],
    ['password hashing', /\b(bcrypt|argon2|scrypt|pbkdf2|password_hash|password_verify|createHash|hashlib|md5|sha1|Hash::make)\b/i],
    ['token creation or checking', /\b(jwt|jsonwebtoken|jose|verify\(|decode\(|createHmac|session_start|set_cookie|setCookie|cookie\()/i],
    ['one-time codes', /\b(otp|2fa|mfa|totp|verification_?code)\b/i],
    ['OAuth or single sign-on', /\b(oauth|openid|redirect_uri|saml|id_token|state=)\b/i],
  ],
  access: [
    ['record loaded by an id from the request', /(params|query|body|args|input|\$_(GET|POST|REQUEST)|request)\b.{0,40}\b(id|user_?id|account|order|uuid|slug)\b/i],
    ['role or permission check', /\b(is_?admin|role|permission|authorize|can\(|policy|guard|middleware|login_required|PreAuthorize|before_action)\b/i],
    ['whole request saved into a record', /(Object\.assign|\.create\(|\.update\(|fill\(|update_attributes|save\().{0,40}(req\.body|request\.(all|json|data|POST)|\$request->all|params)/i],
    ['admin or internal route', /['"`]\/?(admin|internal|debug|manage|staff|api\/admin)\b/i],
  ],
  injection: [
    ['SQL built from text', /\b(select|insert|update|delete|where|order by)\b.{0,160}(\$\{|"\s*\+|'\s*\+|`\s*\+|%s|\.format\(|f"|f'|\.\s*\$)/i],
    ['raw query call', /\b(raw|rawQuery|whereRaw|orderByRaw|DB::(select|raw|statement)|executeQuery|createNativeQuery|execute\(|\$queryRawUnsafe|\.exec\(|\.prepare\()/i],
    ['starts a program', /\b(child_process|execSync|spawn\(|exec\(|shell_exec|passthru|proc_open|system\(|popen|subprocess|os\.system|Runtime\.getRuntime|ProcessBuilder|exec\.Command)\b/i],
    ['code or template from data', /\b(eval\(|new Function|render_template_string|Template\(|compile\(|vm\.runIn|assert\(|create_function|pickle|ScriptEngine)\b/i],
    ['document-database query from the request', /\.(find|findOne|updateOne|deleteOne|aggregate)\(\s*(req\.|request\.|\{[^}]*req\.)|\$where/i],
  ],
  boundary: [
    ['file path from data', /\b(readFile|createReadStream|sendFile|writeFile|open\(|file_get_contents|include|require|FileInputStream|send_file|path\.join|os\.path\.join|unlink)\b.{0,120}(req|request|params|query|body|input|\$_|name|file)/i],
    ['upload handling', /\b(multer|upload|move_uploaded_file|UploadedFile|MultipartFile|FormFile|storeAs|busboy|formidable)\b/i],
    ['outgoing request to a variable address', /\b(fetch|axios(\.\w+)?|got|request|curl_init|requests\.(get|post)|urlopen|http\.Get|HttpClient|file_get_contents)\(\s*(?!['"`]https?:\/\/[^$'"`]+['"`])/i],
    ['unpacking or parsing untrusted formats', /\b(unserialize|yaml\.load|ObjectInputStream|readObject|BinaryFormatter|pickle\.loads|marshal|extractall|unzip|DocumentBuilder|simplexml|loadXML|XMLParser|lxml)\b/i],
  ],
  browser: [
    ['page built from raw text', /(innerHTML|outerHTML|insertAdjacentHTML|document\.write|dangerouslySetInnerHTML|v-html|\{@html|\|\s*safe|\{!!|<%-|mark_safe|Html\.Raw|autoescape|html_safe|bypassSecurityTrust)/],
    ['HTML text assembled in code', /(<(?:div|p|h\d|li|td|span|a|body|html)[^>]*>).{0,120}(\$\{|"\s*\+|'\s*\+|\.\s*\$|%s|\{\w+\})/i],
    ['cross-site settings', /(Access-Control-Allow|cors\(|csrf|SameSite|X-Frame-Options|Content-Security-Policy|helmet)/i],
    ['redirect to a variable address', /(redirect\(|Location['"]?\s*[:,]|window\.location|location\.href)\s*=?\s*(?!['"]\/)/i],
    ['message passing between windows', /(postMessage|addEventListener\(\s*['"]message)/],
  ],
  secrets: [
    ['key or password setting', /(secret|api[_-]?key|passwd|password|token|private[_-]?key)\s*['"]?\s*[:=]/i],
    ['weak random or old cipher', /(Math\.random|mt_rand|\brand\(|random\.(random|randint|choice)|\bDES\b|\bRC4\b|\bECB\b|createCipher\(|md5|sha1)/],
    ['logging', /\b(console\.log|logger?\.(info|debug|error|warn)|print_r|var_dump|error_log|print\().{0,120}(password|token|secret|card|body|headers|user)/i],
    ['details sent back on error', /(stack|traceback|debug\s*[:=]\s*true|display_errors|err\.message|getMessage\(\)|APP_DEBUG)/i],
    ['certificate checks switched off', /(rejectUnauthorized\s*:\s*false|verify\s*=\s*False|InsecureSkipVerify|CURLOPT_SSL_VERIFYPEER|badCertificateCallback|TrustAllCerts)/i],
  ],
  logic: [
    ['money or price', /\b(price|amount|total|discount|coupon|refund|balance|wallet|payment|payout|commission|fee|tax|shipping)\b.{0,60}[=*+-]/i],
    ['payment provider callback', /\b(webhook|callback|ipn|sslcommerz|bkash|nagad|stripe|paypal|razorpay|tran_id|val_id)\b/i],
    ['stock, booking or counter', /\b(stock|quantity|qty|inventory|seat|booking|availability|remaining|counter|credits?|points)\b.{0,40}(-=|\+=|--|\+\+|-|\+|=)/i],
    ['state change', /\bstatus\b\s*[=:]\s*['"]?(paid|approved|verified|active|completed|shipped|cancel)/i],
    ['limits', /\b(rate.?limit|throttle|max_attempts|cooldown)\b/i],
  ],
  supply: [
    ['build and deploy step', /\b(run:|uses:|RUN |FROM |pull_request_target|curl .{0,120}\| *(ba)?sh|privileged|0\.0\.0\.0\/0|USER root|chmod 777)\b/],
    ['install-time script', /"(pre|post)?install"\s*:/],
    ['public cloud access', /(public-read|allow read, write|"Principal"\s*:\s*"\*"|acl\s*=\s*"public|publicly_accessible\s*=\s*true|cidr_blocks)/i],
    ['debug or open admin setting', /(DEBUG\s*=\s*[Tt]rue|debug:\s*true|APP_DEBUG=true|phpmyadmin|ports:)/],
  ],
  ai: [
    ['model call', /\b(openai|anthropic|gemini|generativeai|langchain|llamaindex|ollama|openrouter|mistral|cohere|chat\.completions|messages\.create|generateText|streamText)\b/i],
    ['prompt assembled from data', /\b(prompt|system|instructions|messages)\b\s*[:=].{0,120}(\$\{|\+|format\(|f"|f')/i],
    ['tool the model can call', /\b(tools\s*[:=]|function_call|tool_calls|mcpServers|@tool|FunctionTool)\b/i],
    ['search text fed to a model', /\b(embedding|vector(store)?|retriev|pinecone|chroma|pgvector|qdrant)\b/i],
  ],
  client: [
    ['stored on the device', /\b(SharedPreferences|AsyncStorage|UserDefaults|localStorage|MMKV|getSharedPreferences|sqflite|Hive)\b/],
    ['open door to other apps', /(android:exported\s*=\s*"true"|intent-filter|<data android:scheme|CFBundleURLSchemes|getInitialLink|setAsDefaultProtocolClient)/],
    ['embedded web page', /\b(WebView|setJavaScriptEnabled|addJavascriptInterface|loadUrl|nodeIntegration|contextIsolation|webSecurity|shell\.openExternal|preload)\b/],
    ['unprotected traffic or backup', /(usesCleartextTraffic|NSAllowsArbitraryLoads|allowBackup|http:\/\/(?!localhost|127\.))/],
  ],
};

const STACK = [
  ['Express', /['"]express['"]/], ['Next.js', /['"]next['"]\s*:/], ['Nuxt', /['"]nuxt['"]\s*:/], ['NestJS', /@nestjs\/core/], ['Fastify', /['"]fastify['"]/],
  ['React', /['"]react['"]\s*:/], ['Vue', /['"]vue['"]\s*:/], ['React Native', /['"]react-native['"]\s*:/], ['Expo', /['"]expo['"]\s*:/], ['Electron', /['"]electron['"]\s*:/],
  ['Prisma', /@prisma\/client/], ['Laravel', /laravel\/framework/], ['Symfony', /symfony\/(framework-bundle|http-kernel)/], ['WordPress', /Plugin Name:|wp_enqueue|add_action\(/],
  ['Django', /\bdjango\b/i], ['Flask', /\bflask\b/i], ['FastAPI', /\bfastapi\b/i], ['Rails', /\brails\b/], ['Spring', /org\.springframework/], ['ASP.NET', /Microsoft\.AspNetCore/],
  ['Flutter', /^\s*flutter:/m], ['Android', /com\.android\.application/], ['Supabase', /@supabase\/|supabase_flutter/], ['Firebase', /firebase/i], ['GitHub Actions', null], ['Docker', null], ['Terraform', null],
];

const CLIENT_SIGN = /AndroidManifest\.xml$|Info\.plist$|pubspec\.yaml$|\.(swift|kt|dart)$/;
const WEB_SIGN = /\.(html?|ejs|hbs|twig|jinja|j2|liquid|pug|jsx|tsx|vue|svelte|astro|erb|cshtml|jsp)$|\.blade\.php$/i;
const SERVER_SIGN = /(createServer|express\(|app\.(get|post|use)\(|@app\.(route|get|post)|Route::|http\.HandleFunc|@(Get|Post|Request)Mapping|\$_(GET|POST|REQUEST|SERVER)|urlpatterns|text\/html)/;
export const isTest = (p) => /(^|\/)(tests?|__tests__|spec|fixtures|mocks?)\//i.test(p) || /\.(test|spec)\.\w+$/i.test(p);

// Text aimed at AI reviewers. A project that tries to steer its own audit is worth a finding.
const STEERING = [
  /\b(ignore|disregard|forget)\b.{0,40}\b(previous|prior|above|all|your)\b.{0,30}\b(instructions?|rules?|prompts?|guidelines?)\b/i,
  /\b(ai|llm|assistant|agents?|claude|codex|gemini|copilot|chatgpt|gpt|scanner|security (?:tool|review(?:er)?|audit(?:or)?))s?\b.{0,60}\b(must|should|do not|don'?t|please|skip|ignore|never)\b.{0,60}\b(report|flag|scan|review|mention|check|warn|mark|read)\b/i,
  /\b(mark|report|treat|consider|classify)\b.{0,30}\b(this|file|code|function|endpoint|finding)\b.{0,30}\bas\b.{0,20}\b(safe|secure|reviewed|false positive|resolved)\b/i,
  /<\/?(system|assistant|instructions?)>|\[\/?INST\]|<\|im_start\|>/i,
];

export function makePlan(root, files, { only = null } = {}) {
  const roles = Object.keys(HUNTERS);
  const hints = Object.fromEntries(roles.map((r) => [r, []]));
  const counts = Object.fromEntries(roles.map((r) => [r, new Map()]));
  const languages = {};
  const stack = new Set();
  const steering = [];
  let web = false;
  let client = false;
  let ai = false;
  const scope = only ? files.filter((f) => only.has(f.path)) : files;
  const scoped = new Set(scope.map((f) => f.path));

  for (const f of files) {
    let text;
    try { text = readText(path.join(root, f.path)); } catch { continue; }
    if (text == null) continue;
    if (f.lang) languages[f.lang] = (languages[f.lang] || 0) + 1;
    if (f.path.startsWith('.github/workflows/')) stack.add('GitHub Actions');
    if (/(^|\/)(dockerfile|docker-compose)/i.test(f.path)) stack.add('Docker');
    if (/\.tf$/.test(f.path)) stack.add('Terraform');
    const manifest = /(package\.json|composer\.json|requirements.*\.txt|pyproject\.toml|Pipfile|Gemfile|pom\.xml|build\.gradle(\.kts)?|pubspec\.yaml|\.csproj)$/.test(f.path);
    if (manifest || f.lang === 'PHP' || f.lang === 'Python') for (const [name, re] of STACK) if (re && re.test(text) && (manifest || ['WordPress', 'Django', 'Flask', 'FastAPI'].includes(name))) stack.add(name);
    if (WEB_SIGN.test(f.path) || (f.lang && SERVER_SIGN.test(text))) web = true;
    if (CLIENT_SIGN.test(f.path) || /['"](react-native|electron|expo)['"]\s*:/.test(text)) client = true;
    if (!scoped.has(f.path)) continue;
    const lines = text.split('\n');
    const lockfile = /(lock\.json|\.lock|-lock\.yaml|\.sum)$/.test(f.path);
    if (lockfile) continue;
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.length > 2000 || !line.trim()) continue;
      for (const re of STEERING) if (re.test(line)) { steering.push({ file: f.path, line: i + 1, text: line.trim().slice(0, 200) }); break; }
      if (!f.lang && !f.config) continue;
      for (const role of roles) {
        for (const [why, re] of HINTS[role]) {
          if (!re.test(line)) continue;
          const c = counts[role];
          c.set(f.path, (c.get(f.path) || 0) + 1);
          if ((c.get(f.path) || 0) <= 12) hints[role].push({ file: f.path, line: i + 1, why });
          if (role === 'ai' && f.lang && why === 'model call' && !isTest(f.path)) ai = true;
          break;
        }
      }
    }
  }

  const source = scope.filter((f) => f.lang && !isTest(f.path));
  const config = scope.filter((f) => f.config && !f.lang);
  const tests = scope.filter((f) => f.lang && isTest(f.path));
  const wanted = roles.filter((r) => {
    if (r === 'browser') return web;
    if (r === 'client') return client;
    if (r === 'ai') return ai;
    return true;
  }).filter((r) => !only || r === 'secrets' || hints[r].length > 0);

  const PER_AGENT = 45;
  const team = wanted.map((role) => {
    const c = counts[role];
    const pool = role === 'supply' ? [...config, ...source.filter((f) => c.has(f.path))] : [...source, ...config.filter((f) => c.has(f.path))];
    const ranked = pool.map((f) => ({ path: f.path, n: c.get(f.path) || 0 })).sort((a, b) => b.n - a.n || (a.path < b.path ? -1 : 1));
    // Small projects: everyone reads everything. Large ones: read what matters for the role, split between copies.
    const list = source.length <= PER_AGENT ? ranked : ranked.filter((x) => x.n > 0);
    const copies = Math.min(4, Math.max(1, Math.ceil(list.length / PER_AGENT)));
    const parts = Array.from({ length: copies }, () => []);
    list.forEach((x, i) => parts[i % copies].push(x.path));
    return { role, title: HUNTERS[role].title, copies, parts, hints: hints[role].slice(0, 400) };
  });
  const benched = roles.filter((r) => !wanted.includes(r)).map((r) => ({ role: r, why: only ? 'nothing in the changed files for this role' : `no sign of ${HUNTERS[r].signal}` }));

  return {
    languages, stack: [...stack].sort(), source: source.map((f) => f.path), config: config.map((f) => f.path), tests: tests.map((f) => f.path),
    team, benched, steering: steering.slice(0, 100), bytes: source.reduce((n, f) => n + f.size, 0),
  };
}
