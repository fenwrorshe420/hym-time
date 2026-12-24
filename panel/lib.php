<?php
// Панел за сопственикот: податоци, проверка и запишување во страниците.
// Страниците остануваат обични HTML фајлови: при „Зачувај“ се прават одново од admin/tpl/ и зачуваните податоци.
declare(strict_types=1);

const PAGES = ['index.html', '404.html', 'privatnost/index.html', 'uslovi/index.html', 'en/index.html', 'en/privacy/index.html', 'en/terms/index.html'];
const GUARD = "<?php exit; ?>\n"; // податоците се во .php фајлови: и без .htaccess никој не може да ги прочита преку мрежа
const KEEP = 20;                  // колку претходни верзии се чуваат
const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

date_default_timezone_set('Europe/Skopje');

function dataDir(): string {
    $d = getenv('GTO_DATA') ?: __DIR__ . '/data';
    if (!is_dir($d . '/history') && !@mkdir($d . '/history', 0700, true)) throw new RuntimeException('Папката за податоци не може да се направи.');
    if (!is_file($d . '/.htaccess')) @file_put_contents($d . '/.htaccess', "Require all denied\n");
    foreach (['', '/history'] as $x) if (!is_file($d . $x . '/index.html')) @file_put_contents($d . $x . '/index.html', ''); // без список на фајлови
    return $d;
}
function siteDir(): string { return dirname(__DIR__); }

function readData(string $name): ?array {
    $f = dataDir() . "/$name.php";
    if (!is_file($f)) return null;
    $v = json_decode(substr((string) file_get_contents($f), strlen(GUARD)), true);
    return is_array($v) ? $v : null;
}
// прво во привремен фајл, па преименување: посетител никогаш не добива половина страница
function writeFile(string $f, string $s): void {
    $t = $f . '.' . bin2hex(random_bytes(4)) . '.tmp';
    if (@file_put_contents($t, $s) !== strlen($s) || !@rename($t, $f)) {
        @unlink($t);
        throw new RuntimeException('Не може да се запише ' . basename($f) . '. Провери ги дозволите на серверот.');
    }
}
function writeData(string $name, array $v): void {
    writeFile(dataDir() . "/$name.php", GUARD . json_encode($v, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR));
}

function defaults(): array { return json_decode(substr((string) file_get_contents(__DIR__ . '/default.php'), strlen(GUARD)), true, 32, JSON_THROW_ON_ERROR); }
function content(): array { return readData('content') ?? defaults(); }

function h($s): string { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }

// ===== Проверка на внесеното =====
function str($v, int $max): string {
    $v = is_string($v) ? trim((string) preg_replace('/[\p{Z}\s\p{Cc}]+/u', ' ', $v)) : '';
    return preg_match('/^.{0,' . $max . '}$/u', $v) ? $v : (preg_match('/^.{' . $max . '}/u', $v, $m) ? $m[0] : '');
}
function isTime($v): bool { return is_string($v) && preg_match('/^([01]\d|2[0-3]):[0-5]\d$/D', $v) === 1; }
function isDay($v): bool { return is_string($v) && preg_match('/^(\d{4})-(\d\d)-(\d\d)$/D', $v, $m) === 1 && checkdate((int) $m[2], (int) $m[3], (int) $m[1]); }
function rows($v, int $max): array { return is_array($v) ? array_slice(array_filter($v, 'is_array'), 0, $max, true) : []; }

/** @return array{0:array,1:string[]} податоци и грешки */
function fromForm(array $p): array {
    $err = [];
    $c = ['prices' => [], 'hours' => [], 'days' => [], 'notice' => [], 'reviews' => [], 'contact' => []];

    foreach (rows($p['prices'] ?? null, 12) as $i => $r) {
        $x = ['name' => str($r['name'] ?? '', 60), 'amount' => (string) preg_replace('/[\s.,]/', '', str($r['amount'] ?? '', 12)), 'items' => [], 'top' => (string) $i === (string) ($p['top'] ?? '')];
        foreach (explode("\n", is_string($r['items'] ?? null) ? $r['items'] : '') as $l) if (($l = str($l, 80)) !== '' && count($x['items']) < 8) $x['items'][] = $l;
        if ($x['name'] === '' && $x['amount'] === '' && !$x['items']) continue;
        if ($x['name'] === '') $err[] = 'Цени: на една картичка ѝ недостига назив.';
        if (!preg_match('/^\d{0,6}$/', $x['amount'])) $err[] = 'Цени: износот за „' . $x['name'] . '“ треба да биде само број.';
        $c['prices'][] = $x;
    }
    if (!$c['prices']) $err[] = 'Цени: остави барем една картичка.';

    foreach (['week' => 'Понеделник – Петок', 'sat' => 'Сабота', 'sun' => 'Недела'] as $k => $name) {
        $r = is_array($p['hours'][$k] ?? null) ? $p['hours'][$k] : [];
        $c['hours'][$k] = span($r, "Работно време, $name", $err);
    }
    foreach (rows($p['days'] ?? null, 30) as $r) {
        $d = $r['date'] ?? '';
        $note = str($r['note'] ?? '', 60);
        if ($d === '' && $note === '') continue;
        if (!isDay($d)) { $err[] = 'Празници: избери датум' . ($note !== '' ? " за „{$note}“" : '') . '.'; $d = ''; }
        $c['days'][] = ['date' => $d, 'note' => $note] + span($r, 'Празници', $err);
    }
    usort($c['days'], function ($a, $b) { return strcmp($a['date'], $b['date']); });

    $n = is_array($p['notice'] ?? null) ? $p['notice'] : [];
    $c['notice'] = ['on' => !empty($n['on']), 'text' => str($n['text'] ?? '', 140), 'until' => is_string($n['until'] ?? null) ? $n['until'] : ''];
    if ($c['notice']['until'] !== '' && !isDay($c['notice']['until'])) { $err[] = 'Известување: датумот не е исправен.'; $c['notice']['until'] = ''; }
    if ($c['notice']['on'] && $c['notice']['text'] === '') $err[] = 'Известување: напиши текст или исклучи го.';

    foreach (rows($p['reviews'] ?? null, 12) as $r) {
        $t = str($r['text'] ?? '', 500);
        if ($t !== '') $c['reviews'][] = ['stars' => max(1, min(5, (int) (is_scalar($r['stars'] ?? 5) ? $r['stars'] ?? 5 : 5))), 'text' => $t];
    }

    $k = is_array($p['contact'] ?? null) ? $p['contact'] : [];
    $c['contact'] = ['phone' => str($k['phone'] ?? '', 20), 'instagram' => ltrim(str($k['instagram'] ?? '', 31), '@'), 'address' => str($k['address'] ?? '', 90)];
    if (!preg_match('/^0\d{8}$/', preg_replace('/\D/', '', $c['contact']['phone'])) || !preg_match('/^[\d \/-]+$/', $c['contact']['phone'])) $err[] = 'Контакт: телефонот треба да има 9 цифри, на пример 078 249 903.';
    if (!preg_match('/^[A-Za-z0-9._]{1,30}$/', $c['contact']['instagram'])) $err[] = 'Контакт: внеси го само корисничкото име од Instagram.';
    // адресата оди и во HTML и во податоците за Google, затоа без наводници и посебни знаци
    if (!preg_match('/^[\p{L}\p{N} .,\/()–-]{3,90}$/u', $c['contact']['address'])) $err[] = 'Контакт: адресата смее да има само букви, бројки, запирки, точки и цртички.';
    return [$c, array_values(array_unique($err))];
}
function span(array $r, string $where, array &$err): array {
    $x = ['closed' => !empty($r['closed']), 'open' => $r['open'] ?? '', 'close' => $r['close'] ?? ''];
    if (!isTime($x['open'])) { if (!$x['closed']) $err[] = "$where: внеси од колку часот."; $x['open'] = ''; }
    if (!isTime($x['close'])) { if (!$x['closed']) $err[] = "$where: внеси до колку часот."; $x['close'] = ''; }
    if (!$x['closed'] && $x['open'] !== '' && $x['close'] !== '' && $x['open'] >= $x['close']) $err[] = "$where: затворањето мора да биде после отворањето.";
    return $x;
}

// ===== Правење на страниците =====
/** Англиски за она што го запишува панелот (src/en.mjs). Непознат текст останува како што е напишан. */
function english(string $s): string {
    static $d = null;
    if ($d === null) $d = json_decode(substr((string) file_get_contents(__DIR__ . '/en.php'), strlen(GUARD)), true, 32, JSON_THROW_ON_ERROR);
    return $d[$s] ?? $s;
}
/** Адреса со латиница, за англиските страници */
function latin(string $s): string {
    if (($t = english($s)) !== $s) return $t;
    $c = ['а'=>'a','б'=>'b','в'=>'v','г'=>'g','д'=>'d','ѓ'=>'gj','е'=>'e','ж'=>'zh','з'=>'z','ѕ'=>'dz','и'=>'i','ј'=>'j','к'=>'k','л'=>'l','љ'=>'lj','м'=>'m','н'=>'n','њ'=>'nj','о'=>'o','п'=>'p','р'=>'r','с'=>'s','т'=>'t','ќ'=>'kj','у'=>'u','ф'=>'f','х'=>'h','ц'=>'c','ч'=>'ch','џ'=>'dzh','ш'=>'sh',
        'А'=>'A','Б'=>'B','В'=>'V','Г'=>'G','Д'=>'D','Ѓ'=>'Gj','Е'=>'E','Ж'=>'Zh','З'=>'Z','Ѕ'=>'Dz','И'=>'I','Ј'=>'J','К'=>'K','Л'=>'L','Љ'=>'Lj','М'=>'M','Н'=>'N','Њ'=>'Nj','О'=>'O','П'=>'P','Р'=>'R','С'=>'S','Т'=>'T','Ќ'=>'Kj','У'=>'U','Ф'=>'F','Х'=>'H','Ц'=>'C','Ч'=>'Ch','Џ'=>'Dzh','Ш'=>'Sh'];
    return strtr(strtr($s, ['ТЦ ' => 'TC ', 'Тафталиџе' => 'Taftalidze']), $c);
}
function hoursText(array $x): string { return $x['closed'] ? 'Затворено' : $x['open'] . ' – ' . $x['close']; }
function dayText(string $d, bool $en = false): string { return $en ? date('j M Y', (int) strtotime($d)) : (int) substr($d, 8, 2) . '.' . (int) substr($d, 5, 2) . '.' . substr($d, 0, 4); }

/** @return array{0:array,1:array} она што се запишува меѓу ознаките и замените во шаблонот, на македонски или англиски */
function blocks(array $c, bool $en): array {
    $L = function (string $s) use ($en) { return $en ? english($s) : $s; };
    $T = function (array $x) use ($L) { return $x['closed'] ? $L('Затворено') : hoursText($x); };
    $def = defaults();
    $today = date('Y-m-d');
    $w = $c['hours'];
    $same = array_slice($w['sat'], 0, 3) == array_slice($w['sun'], 0, 3);
    $rows = [['Понеделник – Петок', 'Пон – Пет', $w['week']]];
    if ($same) $rows[] = ['Сабота – Недела', 'Саб – Нед', $w['sat']];
    else array_push($rows, ['Сабота', 'Саб', $w['sat']], ['Недела', 'Нед', $w['sun']]);
    $days = array_values(array_filter($c['days'], function ($d) use ($today) { return $d['date'] >= $today; }));

    $b = [];
    $b['prices'] = implode('', array_map(function ($p) use ($L, $en) {
        return "\n        <article class=\"price" . ($p['top'] ? ' price--featured' : '') . "\">"
            . ($p['top'] ? "\n          <span class=\"price__badge\">" . $L('Најпопуларно') . '</span>' : '')
            . "\n          <h3>" . h($L($p['name'])) . "</h3>\n          <p class=\"price__amount\">" . ($p['amount'] === '' ? '___' : number_format((int) $p['amount'], 0, ',', $en ? ',' : '.')) . ' <small>' . $L('ден.') . '</small></p>'
            . ($p['items'] ? "\n          <ul>" . implode('', array_map(function ($i) use ($L) { return "\n            <li>" . h($L($i)) . '</li>'; }, $p['items'])) . "\n          </ul>" : '')
            . "\n        </article>";
    }, $c['prices'])) . "\n      ";
    $b['hours'] = implode('', array_map(function ($r) use ($L, $T) { return "\n          <tr><td>{$L($r[0])}</td><td>" . $T($r[2]) . '</td></tr>'; }, $rows)) . "\n        ";
    $b['hoursShort'] = implode('', array_map(function ($r) use ($L, $T) { return "\n            <li>{$L($r[1])}: " . $T($r[2]) . '</li>'; }, $rows)) . "\n          ";
    $b['days'] = !$days ? '' : '<ul class="hours__days">' . implode('', array_map(function ($d) use ($L, $T, $en) {
        return '<li data-until="' . $d['date'] . '"><b>' . dayText($d['date'], $en) . '</b> ' . ($d['note'] !== '' ? h($L($d['note'])) . ': ' : '') . '<span>' . ($d['closed'] ? $L('затворено') : $T($d)) . '</span></li>';
    }, $days)) . '</ul>';
    $n = $c['notice'];
    $b['notice'] = $n['on'] && $n['text'] !== '' && ($n['until'] === '' || $n['until'] >= $today) ? '<p class="notice" role="note"' . ($n['until'] !== '' ? ' data-until="' . $n['until'] . '"' : '') . '>' . h($L($n['text'])) . '</p>' : '';

    // за „Отворено сега“ (js/main.js): понеделник до недела, па посебните денови
    $pair = function ($x) { return $x['closed'] ? null : [$x['open'], $x['close']]; };
    $week = [$pair($w['week']), $pair($w['week']), $pair($w['week']), $pair($w['week']), $pair($w['week']), $pair($w['sat']), $pair($w['sun'])];
    $extra = [];
    foreach ($days as $d) $extra[$d['date']] = $pair($d);
    $live = h(json_encode(['w' => $week, 'x' => (object) $extra], JSON_THROW_ON_ERROR));

    // „секој ден од 06:00“ само ако е навистина секој ден
    $open = array_values(array_filter($week));
    $from = array_unique(array_column($open, 0));
    $when = count($open) === 7 ? $L('секој ден') . (count($from) === 1 ? ' ' . $L('од') . ' ' . $from[0] : '') : ($open ? count($open) . ' ' . $L('дена во неделата') : $L('по договор'));
    $cut = function ($t) { return substr($t, -2) === '00' ? substr($t, 0, 2) : $t; };

    // податоци за Google
    $spec = [];
    foreach ([[array_slice(DAYS, 0, 5), $w['week']], [['Saturday'], $w['sat']], [['Sunday'], $w['sun']]] as $s) if (!$s[1]['closed']) $spec[] = ['@type' => 'OpeningHoursSpecification', 'dayOfWeek' => $s[0], 'opens' => $s[1]['open'], 'closes' => $s[1]['close']];
    foreach ($days as $d) $spec[] = ['@type' => 'OpeningHoursSpecification', 'validFrom' => $d['date'], 'validThrough' => $d['date'], 'opens' => $d['closed'] ? '00:00' : $d['open'], 'closes' => $d['closed'] ? '00:00' : $d['close']];

    $a = $def['contact'];
    $k = $c['contact'];
    $tel = function ($p) { return preg_replace('/\D/', '', $p); };
    $swap = [
        $a['phone'] => h($k['phone']), $tel($a['phone']) => $tel($k['phone']), '+389' . substr($tel($a['phone']), 1) => '+389' . substr($tel($k['phone']), 1),
        'instagram.com/' . $a['instagram'] . '/' => 'instagram.com/' . $k['instagram'] . '/', '@' . $a['instagram'] => '@' . $k['instagram'],
        $L($a['address']) => $en ? latin($k['address']) : $k['address'],
        $L('секој ден од 06:00') => $when, $L('пон–пет 06–23') => $w['week']['closed'] ? $L('Скопје') : $L('пон–пет') . ' ' . $cut($w['week']['open']) . '–' . $cut($w['week']['close']),
    ];

    return [$b, $swap, $live, $spec];
}

function render(array $c): array {
    $reviews = "window.REVIEWS = " . json_encode($c['reviews'], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_PRETTY_PRINT | JSON_THROW_ON_ERROR) . ";\n";
    $out = ['js/reviews.js' => $reviews];
    $by = [blocks($c, false), blocks($c, true)];
    foreach (PAGES as $f) {
        [$b, $swap, $live, $spec] = $by[strpos($f, 'en/') === 0 ? 1 : 0];
        $s = file_get_contents(__DIR__ . '/tpl/' . str_replace('/', '-', $f) . '.php');
        if ($s === false) throw new RuntimeException("Недостига шаблонот $f.");
        $s = strtr(substr($s, strlen(GUARD)), $swap); // прво контактот во шаблонот, па внесените текстови: тие остануваат точно како што се напишани
        $s = preg_replace_callback('/<!--\[(\w+)\]-->.*?<!--\[\/\1\]-->/s', function ($m) use ($b) { return $b[$m[1]] ?? ''; }, $s);
        $s = preg_replace_callback('/ data-hours="[^"]*"/', function () use ($live) { return ' data-hours="' . $live . '"'; }, $s);
        $s = preg_replace_callback('/("openingHoursSpecification": )\[.*?\n    \]/s', function ($m) use ($spec) { return $m[1] . json_encode($spec, JSON_UNESCAPED_UNICODE | JSON_HEX_TAG | JSON_THROW_ON_ERROR); }, $s);
        $s = preg_replace('/(js\/reviews\.js\?v=)\w+/', '${1}' . substr(hash('sha256', $reviews), 0, 10), $s);
        if (!is_string($s) || strpos($s, '</html>') === false) throw new RuntimeException("Страницата $f не се направи како што треба.");
        $out[$f] = $s;
    }
    return $out;
}
// запишува само што е сменето; се повикува и при отворање на панелот, па по ново поставување на сајтот промените на сопственикот се враќаат
function publish(array $c): void {
    foreach (render($c) as $f => $s) {
        $to = siteDir() . '/' . $f;
        if (!is_file($to) || file_get_contents($to) !== $s) writeFile($to, $s);
    }
}

/** едно по едно: две барања никогаш не пишуваат истовремено */
function locked(callable $fn) {
    $lock = fopen(dataDir() . '/lock', 'c');
    if (!$lock || !flock($lock, LOCK_EX)) throw new RuntimeException('Во моментов се зачувува друга промена. Пробај пак.');
    try { return $fn(); } finally { flock($lock, LOCK_UN); fclose($lock); }
}
function save(array $c): void {
    locked(function () use ($c) {
        render($c); // ако нешто не е во ред, запира пред да се смени било што
        $old = content();
        if ($old != $c) {
            writeData('history/' . date('Ymd-His') . '-' . bin2hex(random_bytes(2)), $old);
            foreach (array_slice(array_reverse(versions(true)), KEEP) as $v) @unlink(dataDir() . "/history/$v.php");
        }
        writeData('content', $c);
        publish($c);
    });
}
/** имињата на претходните верзии; од најстара (true) или од најнова */
function versions(bool $asc = false): array {
    $v = array_map(function ($f) { return basename($f, '.php'); }, glob(dataDir() . '/history/*.php') ?: []);
    $asc ? sort($v) : rsort($v);
    return $v;
}

// ===== Лозинка и најава =====
const MAX_TRIES = 5;
const LOCK_SECONDS = 900;

function who(string $ip): string { // кај IPv6 еден човек има цел опсег адреси, затоа се брои опсегот
    $b = @inet_pton($ip);
    return hash('sha256', $b !== false && strlen($b) === 16 && substr($b, 0, 12) !== "\0\0\0\0\0\0\0\0\0\0\xff\xff" ? substr($b, 0, 8) : $ip);
}
/** Го брои обидот ПРЕД да се провери лозинката, под катанец: ни многу барања одеднаш не добиваат повеќе од MAX_TRIES. Враќа 0 или секунди чекање. */
function takeTry(string $ip): int {
    return locked(function () use ($ip) {
        $t = array_filter(readData('tries') ?? [], function ($x) { return $x['at'] + LOCK_SECONDS > time(); });
        $k = who($ip);
        if (($t[$k]['n'] ?? 0) >= MAX_TRIES) return $t[$k]['at'] + LOCK_SECONDS - time();
        $t[$k] = ['n' => ($t[$k]['n'] ?? 0) + 1, 'at' => time()];
        writeData('tries', $t);
        return 0;
    });
}
function clearTries(string $ip): void {
    locked(function () use ($ip) { $t = readData('tries') ?? []; unset($t[who($ip)]); writeData('tries', $t); });
}
function badPassword(string $a, string $b): string {
    if (strlen($a) < 10) return 'Лозинката треба да има најмалку 10 знаци.';
    if (strlen($a) > 72) return 'Лозинката е предолга.';
    return $a === $b ? '' : 'Двете лозинки не се исти.';
}

// ===== Заборавена лозинка =====
const RESET_SECONDS = 1800;
const RESET_PER_HOUR = 3;

function isEmail(string $e): bool { return strlen($e) <= 190 && filter_var($e, FILTER_VALIDATE_EMAIL) !== false; }

/** Праќа линк за нова лозинка. Адресата на сајтот е од последната успешна најава, никогаш од ова барање: туѓо Host заглавие не може да го пренасочи линкот. */
function sendReset(array $auth): void {
    locked(function () use ($auth) {
    $old = readData('reset');
    $sent = array_values(array_filter($old['sent'] ?? [], function ($t) { return $t > time() - 3600; }));
    if (count($sent) >= RESET_PER_HOUR) return;
    $token = bin2hex(random_bytes(32));
    $sent[] = time();
    writeData('reset', ['hash' => hash('sha256', $token), 'until' => time() + RESET_SECONDS, 'sent' => $sent]);
    $text = "Здраво,\r\n\r\nПобарана е нова лозинка за панелот на Gym Time Olympia.\r\nОтвори го овој линк и избери нова. Важи 30 минути и само еднаш:\r\n\r\n"
        . $auth['site'] . '/admin/?nova=' . $token . "\r\n\r\nАко не си ти, не прави ништо: старата лозинка и понатаму важи.\r\n";
    if (getenv('GTO_DATA')) { // проба на компјутер: без вистинска пошта
        writeFile(dataDir() . '/mail.txt', 'До: ' . $auth['email'] . "\r\n\r\n" . $text);
        return;
    }
    $domain = (string) preg_replace('/^www\./', '', (string) parse_url($auth['site'], PHP_URL_HOST));
    $head = ['From' => "Gym Time Olympia <noreply@$domain>", 'MIME-Version' => '1.0', 'Content-Type' => 'text/plain; charset=UTF-8', 'Content-Transfer-Encoding' => 'base64'];
    if (!mail($auth['email'], '=?UTF-8?B?' . base64_encode('Нова лозинка за панелот') . '?=', chunk_split(base64_encode($text)), $head)) error_log('panel: поштата за нова лозинка не е испратена');
    });
}
function resetOk(string $token): bool {
    $r = readData('reset');
    return $r && !empty($r['hash']) && $r['until'] > time() && hash_equals($r['hash'], hash('sha256', $token));
}
function endReset(): void { if ($r = readData('reset')) writeData('reset', ['hash' => '', 'until' => 0, 'sent' => $r['sent']]); }
