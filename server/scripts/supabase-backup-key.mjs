import fs from 'node:fs';import crypto from 'node:crypto';
const file=process.env.BACKUP_KEY_FILE;if(!file)throw new Error('Set BACKUP_KEY_FILE outside the repository');
if(!fs.existsSync(file)){fs.writeFileSync(file,crypto.randomBytes(32),{flag:'wx',mode:0o600});if(process.platform==='win32'){const {execFileSync}=await import('node:child_process');execFileSync('icacls',[file,'/inheritance:r','/grant:r',`${process.env.USERDOMAIN}\\${process.env.USERNAME}:(F)`],{stdio:'ignore'});}}
if(fs.readFileSync(file).length!==32)throw new Error('Invalid backup key length');console.log('Backup key file ready; key not displayed');
