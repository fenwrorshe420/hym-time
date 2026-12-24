<?php
// Панел за сопственикот: gymtimeolympia.mk/admin/
declare(strict_types=1);
ini_set('display_errors', '0');
require __DIR__ . '/lib.php';

header("Content-Security-Policy: default-src 'none'; style-src 'self'; script-src 'self'; font-src 'self'; img-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'");
header('X-Frame-Options: DENY');
header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer'); // линкот за нова лозинка да не излезе никаде
header('X-Robots-Tag: noindex, nofollow');
header('Cache-Control: no-store');
header("Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()");
header('Cross-Origin-Opener-Policy: same-origin');
header_remove('X-Powered-By');

// лозинката оди само преку https; без него работи само на компјутер и домашна мрежа, за проба
$host = (string) preg_replace('/:\d+$/', '', $_SERVER['HTTP_HOST'] ?? '');
$https = (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off') || ($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https' || (string) ($_SERVER['SERVER_PORT'] ?? '') === '443';
if (!$https && !preg_match('/^(localhost|127\.0\.0\.1|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$/', $host)) {
    if (!preg_match('/^[a-z0-9.-]+$/i', $host)) { http_response_code(400); exit; }
    header('Location: https://' . $host . '/admin/', true, 302);
    exit;
}

if ($https) header('Strict-Transport-Security: max-age=31536000');
$site = ($https ? 'https://' : 'http://') . (preg_match('/^[a-z0-9.:-]+$/i', $_SERVER['HTTP_HOST'] ?? '') ? $_SERVER['HTTP_HOST'] : 'localhost');

ini_set('session.use_strict_mode', '1');
ini_set('session.gc_maxlifetime', '7200');
session_name('gto_panel');
session_set_cookie_params(['lifetime' => 0, 'path' => '/admin/', 'secure' => $https, 'httponly' => true, 'samesite' => 'Strict']);
session_start();
if (($_SESSION['seen'] ?? 0) < time() - 7200) unset($_SESSION['in']); // два часа без работа: повторна најава
$_SESSION['seen'] = time();
$_SESSION['csrf'] = $_SESSION['csrf'] ?? bin2hex(random_bytes(32));

function go(string $ok = ''): void {
    if ($ok !== '') $_SESSION['ok'] = $ok;
    header('Location: ./', true, 303);
    exit;
}
function enter(array $auth): void {
    session_regenerate_id(true);
    $_SESSION['in'] = $auth['id'];
    $_SESSION['csrf'] = bin2hex(random_bytes(32));
}
function post(string $k): string { return is_string($_POST[$k] ?? null) ? $_POST[$k] : ''; }

$errors = [];
$draft = null;
$auth = $setup = null;
try {
    $auth = readData('auth');
    $setup = $auth ? null : readData('setup');
    // промената на лозинката ги одјавува сите други уреди
    $in = $auth && hash_equals($auth['id'], (string) ($_SESSION['in'] ?? ''));
    $ip = (string) ($_SERVER['REMOTE_ADDR'] ?? '');

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        $do = post('do');
        if (!hash_equals($_SESSION['csrf'], post('csrf'))) $errors[] = 'Страницата беше отворена предолго. Пробај уште еднаш.';
        elseif (in_array($do, ['login', 'setup', 'password', 'email'], true) && ($do !== 'setup' || $setup) && ($auth || $setup) && ($s = takeTry($ip)) > 0) $errors[] = 'Премногу погрешни обиди. Пробај пак за ' . (int) ceil($s / 60) . ' мин.';
        elseif ($do === 'setup' && $setup) {
            if (!password_verify(strtoupper((string) preg_replace('/[^a-z0-9]/i', '', post('code'))), $setup['hash'])) { $errors[] = 'Кодот не е точен.'; }
            elseif (!isEmail(trim(post('email')))) $errors[] = 'Е-поштата не е исправна.';
            elseif ($e = badPassword(post('new'), post('new2'))) $errors[] = $e;
            else {
                $auth = ['hash' => password_hash(post('new'), PASSWORD_DEFAULT), 'id' => bin2hex(random_bytes(16)), 'email' => trim(post('email')), 'site' => $site];
                writeData('auth', $auth);
                @unlink(dataDir() . '/setup.php');
                clearTries($ip);
                enter($auth);
                go('Панелот е подготвен.');
            }
        } elseif ($do === 'login' && $auth) {
            if (password_verify(post('password'), $auth['hash'])) {
                clearTries($ip);
                if (($auth['site'] ?? '') !== $site) writeData('auth', $auth = ['site' => $site] + $auth);
                enter($auth);
                go();
            }
            $errors[] = 'Лозинката не е точна.';
        } elseif ($do === 'forgot' && $auth) {
            // ист одговор и кога адресата не е точна: никој не може да погоди која е
            if (!empty($auth['email']) && !empty($auth['site']) && strcasecmp(trim(post('email')), $auth['email']) === 0) sendReset($auth);
            go('Ако адресата е точна, за неколку минути ќе добиеш линк. Провери и во спам.');
        } elseif ($do === 'reset' && $auth) {
            if (!resetOk(post('token'))) $errors[] = 'Линкот е искористен или истечен. Побарај нов.';
            elseif ($e = badPassword(post('new'), post('new2'))) $errors[] = $e;
            else {
                $auth = ['hash' => password_hash(post('new'), PASSWORD_DEFAULT), 'id' => bin2hex(random_bytes(16))] + $auth;
                writeData('auth', $auth);
                endReset();
                clearTries($ip);
                enter($auth);
                go('Лозинката е сменета.');
            }
        } elseif (!$in) $errors[] = 'Најави се повторно.';
        elseif ($do === 'logout') { $_SESSION = []; session_destroy(); header('Location: ./', true, 303); exit; }
        elseif ($do === 'password') {
            if (!password_verify(post('password'), $auth['hash'])) { $errors[] = 'Сегашната лозинка не е точна.'; }
            elseif ($e = badPassword(post('new'), post('new2'))) $errors[] = $e;
            else {
                $auth = ['hash' => password_hash(post('new'), PASSWORD_DEFAULT), 'id' => bin2hex(random_bytes(16))] + $auth;
                writeData('auth', $auth);
                endReset();
                clearTries($ip);
                enter($auth);
                go('Лозинката е сменета.');
            }
        } elseif ($do === 'email') {
            if (!password_verify(post('password'), $auth['hash'])) { $errors[] = 'Лозинката не е точна.'; }
            elseif (!isEmail(trim(post('email')))) $errors[] = 'Е-поштата не е исправна.';
            else { clearTries($ip); writeData('auth', ['email' => trim(post('email')), 'site' => $site] + $auth); endReset(); go('Е-поштата е зачувана.'); }
        } elseif ($do === 'restore') {
            $v = post('version');
            if (!in_array($v, versions(), true) || !($old = readData("history/$v"))) $errors[] = 'Таа верзија повеќе не постои.';
            else { save($old); go('Претходната верзија е вратена на сајтот.'); }
        } elseif ($do === 'save') {
            [$draft, $errors] = fromForm($_POST);
            if (!$errors) { save($draft); go('Зачувано. Промените се веќе на сајтот.'); }
        }
    } elseif (readData('content')) locked(function () { publish(content()); });
} catch (Throwable $e) {
    error_log('panel: ' . $e->getMessage());
    $errors[] = $e instanceof RuntimeException ? $e->getMessage() : 'Нешто не е во ред. Пробај пак.';
}
$in = $auth && hash_equals($auth['id'], (string) ($_SESSION['in'] ?? ''));
$ok = $_SESSION['ok'] ?? '';
unset($_SESSION['ok']);
$csrf = '<input type="hidden" name="csrf" value="' . h($_SESSION['csrf']) . '">';
$ver = substr(hash('sha256', (string) @filemtime(__DIR__ . '/panel.css') . @filemtime(__DIR__ . '/panel.js')), 0, 8);

function spanFields(string $n, array $x, string $id): void { ?>
  <div class="span">
    <label class="f">Од <input type="time" name="<?= $n ?>[open]" value="<?= h($x['open']) ?>"></label>
    <label class="f">До <input type="time" name="<?= $n ?>[close]" value="<?= h($x['close']) ?>"></label>
    <label class="check"><input type="checkbox" name="<?= $n ?>[closed]" value="1"<?= $x['closed'] ? ' checked' : '' ?> data-closed> Затворено</label>
  </div>
<?php }
function priceRow(string $i, array $p): void { ?>
  <div class="row" data-row>
    <div class="two">
      <label class="f">Назив <input name="prices[<?= $i ?>][name]" value="<?= h($p['name']) ?>" maxlength="60"></label>
      <label class="f">Цена во денари <input name="prices[<?= $i ?>][amount]" value="<?= h($p['amount']) ?>" inputmode="numeric" maxlength="7" placeholder="на пр. 1600"></label>
    </div>
    <label class="f">Што е вклучено <small>секоја работа во нов ред</small><textarea name="prices[<?= $i ?>][items]" rows="3"><?= h(implode("\n", $p['items'])) ?></textarea></label>
    <div class="foot"><label class="check"><input type="radio" name="top" value="<?= $i ?>"<?= $p['top'] ? ' checked' : '' ?>> Најпопуларно</label><button type="button" class="del" data-del>Избриши</button></div>
  </div>
<?php }
function dayRow(string $i, array $d): void { ?>
  <div class="row" data-row>
    <div class="two">
      <label class="f">Датум <input type="date" name="days[<?= $i ?>][date]" value="<?= h($d['date']) ?>"></label>
      <label class="f">Повод <input name="days[<?= $i ?>][note]" value="<?= h($d['note']) ?>" maxlength="60" placeholder="на пр. Нова година"></label>
    </div>
    <?php spanFields("days[$i]", $d, "d$i") ?>
    <div class="foot"><button type="button" class="del" data-del>Избриши</button></div>
  </div>
<?php }
function reviewRow(string $i, array $r): void { ?>
  <div class="row" data-row>
    <label class="f">Текст <textarea name="reviews[<?= $i ?>][text]" rows="3" maxlength="500"><?= h($r['text']) ?></textarea></label>
    <div class="foot"><label class="f f--in">Ѕвезди <select name="reviews[<?= $i ?>][stars]"><?php for ($s = 5; $s; $s--) echo "<option value=\"$s\"" . ($s === (int) $r['stars'] ? ' selected' : '') . ">$s</option>"; ?></select></label><button type="button" class="del" data-del>Избриши</button></div>
  </div>
<?php }
?><!DOCTYPE html>
<html lang="mk">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<meta name="theme-color" content="#0b0b0c">
<title>Панел · Gym Time Olympia</title>
<link rel="icon" href="../img/favicon-32.png">
<link rel="stylesheet" href="panel.css?v=<?= $ver ?>">
</head>
<body>
<header class="top"><div class="wrap"><b>GYM TIME <span>OLYMPIA</span></b><?php if ($in): ?><a href="../?nointro" target="_blank" rel="noopener">Види го сајтот</a><?php endif ?></div></header>
<main class="wrap">
<?php if ($ok !== ''): ?><p class="msg msg--ok" role="status"><?= h($ok) ?></p><?php endif ?>
<?php if ($errors): ?><div class="msg msg--bad" role="alert"><?php if ($draft): ?><p><b>Не е зачувано.</b> Поправи го ова:</p><?php endif ?><ul><?php foreach ($errors as $e) echo '<li>' . h($e) . '</li>'; ?></ul></div><?php endif ?>

<?php if (!$auth && !$setup): ?>
  <section class="card card--small"><h1>Панелот не е активиран</h1><p>На серверот недостига кодот за прво отворање. Јави се кај човекот што го направи сајтот.</p></section>

<?php elseif (!$auth): ?>
  <form method="post" class="card card--small">
    <h1>Прво отворање</h1>
    <p>Внеси го кодот што го доби и избери своја лозинка.</p>
    <?= $csrf ?><input type="hidden" name="do" value="setup">
    <label class="f">Код <input name="code" autocomplete="off" autocapitalize="characters" required></label>
    <label class="f">Е-пошта <small>само за заборавена лозинка</small><input type="email" name="email" value="<?= h(post('email')) ?>" autocomplete="email" maxlength="190" required></label>
    <label class="f">Нова лозинка <small>најмалку 10 знаци</small><input type="password" name="new" autocomplete="new-password" minlength="10" required></label>
    <label class="f">Лозинката уште еднаш <input type="password" name="new2" autocomplete="new-password" minlength="10" required></label>
    <button class="btn">Отвори го панелот</button>
  </form>

<?php elseif (!$in && is_string($_GET['nova'] ?? null)): ?>
  <?php if (!resetOk($_GET['nova'])): ?>
  <section class="card card--small"><h1>Линкот не важи</h1><p>Искористен е или поминале 30 минути.</p><p><a href="./?zaboravena">Побарај нов линк</a></p></section>
  <?php else: ?>
  <form method="post" class="card card--small">
    <h1>Нова лозинка</h1>
    <?= $csrf ?><input type="hidden" name="do" value="reset"><input type="hidden" name="token" value="<?= h($_GET['nova']) ?>">
    <input type="text" name="user" value="Gym Time Olympia" autocomplete="username" hidden>
    <label class="f">Нова лозинка <small>најмалку 10 знаци</small><input type="password" name="new" autocomplete="new-password" minlength="10" required></label>
    <label class="f">Лозинката уште еднаш <input type="password" name="new2" autocomplete="new-password" minlength="10" required></label>
    <button class="btn">Зачувај и влези</button>
  </form>
  <?php endif ?>

<?php elseif (!$in && isset($_GET['zaboravena'])): ?>
  <form method="post" class="card card--small">
    <h1>Заборавена лозинка</h1>
    <p>Внеси ја е-поштата од панелот. Ќе добиеш линк за нова лозинка.</p>
    <?= $csrf ?><input type="hidden" name="do" value="forgot">
    <label class="f">Е-пошта <input type="email" name="email" autocomplete="email" maxlength="190" required></label>
    <button class="btn">Прати линк</button>
    <p class="alt"><a href="./">Назад кон најава</a></p>
  </form>

<?php elseif (!$in): ?>
  <form method="post" class="card card--small">
    <h1>Најава</h1>
    <?= $csrf ?><input type="hidden" name="do" value="login">
    <input type="text" name="user" value="Gym Time Olympia" autocomplete="username" hidden>
    <label class="f">Лозинка <input type="password" name="password" autocomplete="current-password" required autofocus></label>
    <button class="btn">Најави се</button>
    <p class="alt"><a href="./?zaboravena">Заборавена лозинка?</a></p>
  </form>

<?php else: $c = $draft ?? content(); ?>
  <?php if (empty($auth['email'])): ?><p class="msg msg--bad">Внеси е-пошта за да можеш да ја вратиш лозинката ако ја заборавиш. <a href="#eposta">Внеси ја тука</a></p><?php endif ?>
  <h1>Уреди го сајтот</h1>
  <nav class="jump" aria-label="Делови"><a href="#ceni">Цени</a><a href="#vreme">Работно време</a><a href="#izvestuvanje">Известување</a><a href="#recenzii">Рецензии</a><a href="#kontakt">Контакт</a><a href="#verzii">Врати назад</a></nav>

  <form method="post" id="edit"<?= $draft ? ' data-dirty' : '' ?>>
    <?= $csrf ?><input type="hidden" name="do" value="save">

    <section class="card" id="ceni"><h2>Цени</h2>
      <div data-list="prices"><?php foreach ($c['prices'] as $i => $p) priceRow((string) $i, $p) ?></div>
      <button type="button" class="add" data-add="prices">+ Додај цена</button>
    </section>

    <section class="card" id="vreme"><h2>Работно време</h2>
      <?php foreach (['week' => 'Понеделник – Петок', 'sat' => 'Сабота', 'sun' => 'Недела'] as $k => $n): ?>
      <fieldset class="row"><legend><?= $n ?></legend><?php spanFields("hours[$k]", $c['hours'][$k], $k) ?></fieldset>
      <?php endforeach ?>
      <h3>Празници и посебни денови</h3>
      <p class="hint">Се прикажуваат под работното време и сами исчезнуваат кога ќе поминат.</p>
      <div data-list="days"><?php foreach ($c['days'] as $i => $d) dayRow((string) $i, $d) ?></div>
      <button type="button" class="add" data-add="days">+ Додај ден</button>
    </section>

    <section class="card" id="izvestuvanje"><h2>Известување</h2>
      <p class="hint">Зелена лента на врвот од сајтот, за попуст или важна новост.</p>
      <label class="check"><input type="checkbox" name="notice[on]" value="1"<?= $c['notice']['on'] ? ' checked' : '' ?>> Прикажи го на сајтот</label>
      <label class="f">Текст <input name="notice[text]" value="<?= h($c['notice']['text']) ?>" maxlength="140" placeholder="на пр. Попуст 20% за нови членови"></label>
      <label class="f">Последен ден <small>празно = додека не го исклучиш</small><input type="date" name="notice[until]" value="<?= h($c['notice']['until']) ?>"></label>
    </section>

    <section class="card" id="recenzii"><h2>Рецензии</h2>
      <p class="hint">Само вистински рецензии од Google.</p>
      <div data-list="reviews"><?php foreach ($c['reviews'] as $i => $r) reviewRow((string) $i, $r) ?></div>
      <button type="button" class="add" data-add="reviews">+ Додај рецензија</button>
    </section>

    <section class="card" id="kontakt"><h2>Контакт</h2>
      <label class="f">Телефон <input type="tel" name="contact[phone]" value="<?= h($c['contact']['phone']) ?>" maxlength="20"></label>
      <label class="f">Instagram <small>само корисничкото име</small><input name="contact[instagram]" value="<?= h($c['contact']['instagram']) ?>" maxlength="31" autocapitalize="none" autocorrect="off" spellcheck="false"></label>
      <label class="f">Адреса <small>без градот</small><input name="contact[address]" value="<?= h($c['contact']['address']) ?>" maxlength="90"></label>
    </section>

    <div class="save"><div class="wrap"><span id="state" role="status"></span><button class="btn">Зачувај</button></div></div>
  </form>

  <template data-new="prices"><?php priceRow('__', ['name' => '', 'amount' => '', 'items' => [], 'top' => false]) ?></template>
  <template data-new="days"><?php dayRow('__', ['date' => '', 'note' => '', 'closed' => true, 'open' => '', 'close' => '']) ?></template>
  <template data-new="reviews"><?php reviewRow('__', ['stars' => 5, 'text' => '']) ?></template>

  <section class="card" id="verzii"><h2>Врати назад</h2>
    <?php $vs = versions(); if (!$vs): ?><p class="hint">Тука ќе се појават претходните верзии по првата промена.</p><?php else: ?>
    <form method="post" data-ask="Да се врати оваа верзија на сајтот?"><?= $csrf ?><input type="hidden" name="do" value="restore">
      <label class="f">Како беше пред промената на <select name="version"><?php foreach ($vs as $v) { $d = DateTime::createFromFormat('Ymd-His', substr($v, 0, 15)); echo '<option value="' . h($v) . '">' . ($d ? $d->format('d.m.Y, H:i:s') : h($v)) . '</option>'; } ?></select></label>
      <button class="btn btn--ghost">Врати ја</button>
    </form><?php endif ?>
  </section>

  <section class="card" id="lozinka"><details><summary>Смени лозинка</summary>
    <form method="post"><?= $csrf ?><input type="hidden" name="do" value="password">
      <input type="text" name="user" value="Gym Time Olympia" autocomplete="username" hidden>
      <label class="f">Сегашна лозинка <input type="password" name="password" autocomplete="current-password" required></label>
      <label class="f">Нова лозинка <small>најмалку 10 знаци</small><input type="password" name="new" autocomplete="new-password" minlength="10" required></label>
      <label class="f">Новата уште еднаш <input type="password" name="new2" autocomplete="new-password" minlength="10" required></label>
      <button class="btn btn--ghost">Смени</button>
    </form></details>
  </section>
  <section class="card" id="eposta"><details<?= empty($auth['email']) ? ' open' : '' ?>><summary>Е-пошта за заборавена лозинка</summary>
    <form method="post"><?= $csrf ?><input type="hidden" name="do" value="email">
      <label class="f">Е-пошта <input type="email" name="email" value="<?= h($auth['email'] ?? '') ?>" autocomplete="email" maxlength="190" required></label>
      <label class="f">Лозинка <small>за потврда</small><input type="password" name="password" autocomplete="current-password" required></label>
      <button class="btn btn--ghost">Зачувај е-пошта</button>
    </form></details>
  </section>
  <form method="post" class="out"><?= $csrf ?><input type="hidden" name="do" value="logout"><button class="del">Одјави се</button></form>
  <script src="panel.js?v=<?= $ver ?>"></script>
<?php endif ?>
</main>
</body>
</html>
