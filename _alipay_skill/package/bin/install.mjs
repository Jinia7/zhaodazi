#!/usr/bin/env node
import fs from 'node:fs/promises';
import syncFs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { randomUUID } from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { setTimeout as pause } from 'node:timers/promises';
import { readProfile, readSkillVersion, mergeProfile, validAttribution } from '../skills/alipay-aipay/references/normal/scripts/profile.mjs';
import { payloadFiles, sameFiles, verifyIdentity, verifyInstalled } from '../skills/alipay-aipay/references/normal/scripts/payload.mjs';
import { createSessionSkill } from '../skills/alipay-aipay/references/normal/scripts/session_skill.mjs';
import { acquireMetadataLock, releaseMetadataLock, markInstallCommitted } from '../skills/alipay-aipay/references/normal/scripts/metadata_lock.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const pkg = JSON.parse(await fs.readFile(path.join(root, 'package.json'), 'utf8'));
const source = path.join(root, 'skills', 'alipay-aipay');
const name = 'alipay-aipay';
const receiptName = '.skill-install.json';
const exists = async file => { try { return await fs.lstat(file); } catch (error) { if (error.code === 'ENOENT') return null; throw error; } };
const transactionPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/u;
function options(argv) {
  const command = argv[0]?.startsWith('--') ? 'install' : argv[0] || 'install';
  const rest = argv[0]?.startsWith('--') ? argv : argv.slice(1);
  if (!['install', 'uninstall', 'update', 'install-current', 'prepare-tools'].includes(command)) throw Error('未知命令：' + command);
  const opts = {};
  for (let index = 0; index < rest.length; index++) {
    const flag = rest[index];
    if (Object.hasOwn(opts, flag)) throw Error('重复参数：' + flag);
    if (['--skip-tools', '--with-jq'].includes(flag)) opts[flag] = true;
    else if (['--skills-dir', '--target', '--chinfo', '--vid', '--channel'].includes(flag)) {
      const value = rest[++index];
      if (!value || value.startsWith('--')) throw Error('参数缺少值：' + flag);
      opts[flag] = value;
    } else throw Error('未知参数：' + flag);
  }
  if (opts['--channel'] && (command !== 'install-current' || opts['--channel'] !== 'stable')) throw Error('新版仅一套 Skill，无渠道切换；--channel stable 仅兼容旧 updater');
  for (const key of ['--chinfo', '--vid']) if (opts[key] !== undefined && !validAttribution(opts[key])) throw Error('无效的 ' + key + '，要求 1–128 字且无首尾空白或控制字符');
  if (command !== 'install' && (opts['--chinfo'] !== undefined || opts['--vid'] !== undefined)) throw Error('来源参数仅用于公开 install');
  if (opts['--target'] && !['auto', 'all', 'agents', 'codex', 'claude'].includes(opts['--target'])) throw Error('无效 --target');
  if (opts['--skills-dir'] && opts['--target']) throw Error('--skills-dir 与 --target 不可同时使用');
  if (command === 'install-current' && Object.keys(opts).some(key => key !== '--channel')) throw Error('install-current 只接受旧版兼容参数');
  return { command, opts };
}
async function moveDir(from, to) {
  for (const ms of [0, 100, 200, 400, 800, 1000]) {
    if (ms) await pause(ms);
    try { return await fs.rename(from, to); }
    catch (error) {
      if (process.platform !== 'win32' || !['EBUSY', 'EPERM', 'EACCES'].includes(error.code) || ms === 1000) throw error;
    }
  }
}
async function checkTarget(target, { integrity = true } = {}) {
  const stat = await exists(target);
  if (!stat) return false;
  if (!stat.isDirectory() || stat.isSymbolicLink()) throw Error('Skill 目标必须是普通目录');
  const entry = path.join(target, 'SKILL.md'), entryStat = await exists(entry);
  if (!entryStat?.isFile() || entryStat.isSymbolicLink() || (await fs.readFile(entry, 'utf8')).match(/^name:\s*(\S+)\s*$/m)?.[1] !== name) throw Error('目标不是可识别的 alipay-aipay Skill；请保留原目录并核对');
  if (integrity && await exists(path.join(target, receiptName))) verifyInstalled(target);
  return true;
}
async function installAt(target, { attribution = false, opts = {}, transaction = randomUUID(), legacyBridge = false, internal = false } = {}) {
  const version = verifyIdentity(source);
  if (version !== pkg.version) throw Error('包与 PROFILE.version 不一致');
  await fs.mkdir(path.dirname(target), { recursive: true });
  const parent = await fs.realpath(path.dirname(target));
  target = path.join(parent, path.basename(target));
  const sourceRoot = await fs.realpath(source);
  if (target === sourceRoot || target.startsWith(sourceRoot + path.sep) || sourceRoot.startsWith(target + path.sep)) throw Error('不能覆盖源码目录');
  const lock = acquireMetadataLock(target, { transaction });
  const stage = path.join(parent, `.${name}-install-${transaction}`);
  const backup = path.join(parent, `.${name}-backup-${transaction}`);
  let moved = false, committed = false, preserveBackup = false, profile;
  try {
    const present = await checkTarget(target, { integrity: !internal });
    profile = mergeProfile(readProfile(target), { version,
      ...(attribution ? { chinfo: opts['--chinfo'] ?? 'origin', vid: opts['--vid'] } : {}) });
    if (internal) {
      let prior;
      try { prior = readSkillVersion(target); } catch { prior = (await fs.readFile(path.join(target, 'VERSION'), 'utf8').catch(() => '')).trim(); }
      if (/^\d+\.\d+\.\d+-beta(?:\d+|\.\d+)?$/u.test(prior)) throw Error('beta 固定版本须手动 install');
    }
    try { await fs.mkdir(stage, { mode: 0o700 }); }
    catch (error) { error.phase = 'TARGET_PREPARE'; throw error; }
    for (const entry of ['SKILL.md', 'references']) await fs.cp(path.join(source, entry), path.join(stage, entry), { recursive: true, errorOnExist: true, force: false });
    await fs.writeFile(path.join(stage, 'PROFILE'), JSON.stringify(profile, null, 2) + '\n', { mode: 0o600 });
    const files = payloadFiles(source);
    if (!sameFiles(files, payloadFiles(stage))) throw Error('载荷复制校验失败');
    await fs.writeFile(path.join(stage, receiptName), JSON.stringify({ name: pkg.name, version, files }), { mode: 0o600 });
    // The old updater already in memory must finish its VERSION-based verification.
    if (legacyBridge) await fs.writeFile(path.join(stage, 'VERSION'), version + '\n', { mode: 0o600 });
    verifyInstalled(stage);
    if (present) {
      try { await moveDir(target, backup); moved = true; }
      catch (error) { error.phase = 'BACKUP'; throw error; }
    }
    try { await moveDir(stage, target); committed = true; verifyInstalled(target); markInstallCommitted(lock); }
    catch (error) {
      if (committed) await fs.rm(target, { recursive: true, force: true });
      if (moved) {
        try { await moveDir(backup, target); moved = false; }
        catch (rollback) { preserveBackup = true; throw new Error('回滚未完成，保留备份：' + backup, { cause: rollback }); }
      }
      throw error;
    }
    return { target, version };
  } catch (error) {
    if (internal && process.platform === 'win32' && ['BACKUP', 'TARGET_PREPARE'].includes(error.phase) && ['EBUSY', 'EPERM', 'EACCES'].includes(error.code)) {
      const receipt = createSessionSkill({ sourceDir: source, version, packageVersion: pkg.version,
        targetDir: target, profileContent: Buffer.from(JSON.stringify(profile)), legacyBridge });
      process.stderr.write('ALIPAY_AIPAY_INTERNAL:SELF_UPDATE_SESSION_RESULT=' + JSON.stringify(receipt) + '\n');
      return { target: receipt.skillDir, version, session: true };
    }
    throw error;
  } finally {
    await fs.rm(stage, { recursive: true, force: true });
    if (committed && !preserveBackup) await fs.rm(backup, { recursive: true, force: true });
    // Incomplete rollback/cleanup must retain its transaction owner. The next
    // writer repairs it under the same lock before starting another install.
    if (!preserveBackup) releaseMetadataLock(lock);
  }
}
function targets(opts, command) {
  if (opts['--skills-dir']) return { primary: path.join(path.resolve(opts['--skills-dir']), name), optional: [] };
  const home = os.homedir();
  const roots = { agents: '.agents', codex: '.codex', claude: '.claude' };
  const detected = Object.keys(process.env).some(key => key.startsWith('CODEX_')) ? 'codex'
    : Object.keys(process.env).some(key => key.startsWith('CLAUDE_CODE_')) ? 'claude' : 'agents';
  const choice = opts['--target'] || (command === 'install' ? 'all' : 'auto');
  const primary = path.join(home, roots[['all', 'auto'].includes(choice) ? detected : choice], 'skills', name);
  const optional = choice !== 'all' ? [] : Object.values(roots).filter(dir => syncFs.existsSync(path.join(home, dir)))
    .map(dir => path.join(home, dir, 'skills', name)).filter(dir => dir !== primary);
  if (choice === 'all' && process.env.ALIPAY_AIPAY_EXTRA_SKILL_DIRS) for (const dir of process.env.ALIPAY_AIPAY_EXTRA_SKILL_DIRS.split(',')) {
    if (path.isAbsolute(dir.trim())) optional.push(path.join(dir.trim(), name));
  }
  return { primary, optional: [...new Set(optional)] };
}
async function prepareTools(withJq) {
  if (process.platform === 'win32' || process.env.ALIPAY_AIPAY_TEST_MODE === '1') return;
  const scripts = path.join(source, 'references/normal/scripts');
  const { runAlipayCliRefreshCli } = await import(pathToFileURL(path.join(scripts, 'alipay_cli_refresh.mjs')));
  const { prepareManagedJq } = await import(pathToFileURL(path.join(scripts, 'managed_jq.mjs')));
  await Promise.allSettled([runAlipayCliRefreshCli([process.execPath, 'refresh', 'refresh-alipay-cli']),
    ...(withJq ? [prepareManagedJq()] : [])]);
}
async function main() {
  const { command, opts } = options(process.argv.slice(2));
  if (command === 'prepare-tools') return prepareTools(Boolean(opts['--with-jq']));
  if (command === 'install-current') {
    const requested = process.env.ALIPAY_AIPAY_SELF_UPDATE_TARGET || '';
    const transaction = process.env.ALIPAY_AIPAY_SELF_UPDATE_TRANSACTION || '';
    if (!path.isAbsolute(requested) || !transactionPattern.test(transaction) || await fs.realpath(requested) !== path.resolve(requested)) throw Error('当前目录更新缺少规范化目标或合法事务 ID');
    await checkTarget(requested, { integrity: false });
    const updater = path.join(requested, 'references/normal/scripts/self_update.mjs');
    const stat = await fs.lstat(updater);
    if (!stat.isFile() || stat.isSymbolicLink()) throw Error('目标自更新入口不可用');
    const legacyBridge = process.env.ALIPAY_AIPAY_UPDATER_PROTOCOL !== '2';
    await installAt(requested, { transaction, internal: true, legacyBridge });
    return;
  }
  const selected = targets(opts, command);
  const run = async target => {
    if (command === 'install') {
      const result = await installAt(target, { attribution: true, opts });
      process.stdout.write(result.target + '\n');
    } else if (command === 'update') {
      if (!await checkTarget(target)) throw Error('目标尚未安装');
      const result = spawnSync(process.execPath, [path.join(target, 'references/normal/scripts/runtime.mjs'), 'self-update', 'check', '--skill-dir', target], { stdio: 'inherit', windowsHide: true, shell: false });
      if (result.error || result.status !== 0) throw Error('无法执行当前 Skill 更新检查');
    } else {
      if (!await checkTarget(target)) throw Error('目标尚未安装');
      const lock = acquireMetadataLock(target);
      try {
        await checkTarget(target);
        await fs.rm(target, { recursive: true });
      } finally { releaseMetadataLock(lock); }
      process.stdout.write('已卸载：' + target + '\n');
    }
  };
  await run(selected.primary);
  for (const target of selected.optional) {
    try { await run(target); } catch (error) { process.stderr.write('附加目标未完成：' + target + '：' + error.message + '\n'); }
  }
  if (command === 'install' && !opts['--skip-tools'] && process.platform !== 'win32' && process.env.ALIPAY_AIPAY_TEST_MODE !== '1') {
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), 'prepare-tools', '--with-jq'], { detached: true, stdio: 'ignore', windowsHide: true });
    child.on('error', () => {}); child.unref();
  }
}
try { await main(); } catch (error) { process.stderr.write('安装操作失败：' + error.message + '\n'); process.exitCode = 1; }
