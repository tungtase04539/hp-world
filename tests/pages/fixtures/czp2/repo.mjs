import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {planBuild} from '../../../../tools/build_pages.mjs';

// All Git settings are local and inert; fixtures never consult user auth/config.
export function fixture(t, files = {}, policy = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rg2-release-'));
  t.after(() => fs.rmSync(dir, {recursive:true, force:true}));
  const repo = path.join(dir, 'repo'), inert = path.join(dir, 'inert');
  fs.mkdirSync(repo); fs.mkdirSync(inert);
  const emptyGitConfig = path.join(inert, 'empty.gitconfig');
  fs.writeFileSync(emptyGitConfig, '');
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  Object.assign(env, {GIT_CONFIG_NOSYSTEM:'1', GIT_CONFIG_GLOBAL:emptyGitConfig, GIT_CONFIG_SYSTEM:emptyGitConfig, GIT_TERMINAL_PROMPT:'0'});
  const git = (...args) => execFileSync('git', ['-c','commit.gpgsign=false','-c','tag.gpgsign=false','-c','gc.auto=0','-c','maintenance.auto=false','-c',`core.hooksPath=${inert}`,'-c',`init.templateDir=${inert}`,'-C',repo,...args], {env, encoding:'utf8', timeout:30000, stdio:['ignore','pipe','pipe']}).trim();
  const write = (file, source) => { const target=path.join(repo,file);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,source); };
  git('init','-q'); git('config','user.name','RG2 fixture'); git('config','user.email','rg2@example.invalid');
  git('config','core.autocrlf','false');
  write('assets/a.glb','fixture'); write('assets_lite/a.glb','fixture');
  git('add','.'); git('commit','-qm','storage'); const sha=git('rev-parse','HEAD');
  git('rm','-rq','assets','assets_lite');
  write('index.html','<script type="module" src="js/main.js"></script>');
  write('privacy.html','<p>Privacy</p>'); write('js/main.js','export const ready=true;');
  write('js/world.js',"export const model='assets/a.glb';"); write('js/vehicles.js','');
  write('js/assets.js',`const ASSETS_SHA = '${sha}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\n`);
  write('js/glbparts.js','export const GLB_PART_BYTES=1024;');
  for (const [file, source] of Object.entries(files)) write(file, source);
  git('add','.'); git('commit','-qm','release sources');
  const manifest={include:[{glob:'index.html'},{glob:'privacy.html'},{glob:'js/**/*.js'},{glob:'content/**/*.json'}],...policy};
  return {repo, git, write, plan:() => planBuild({repo,manifest,date:new Date(0),withCityx:false})};
}
