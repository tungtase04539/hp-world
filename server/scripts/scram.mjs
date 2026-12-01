import crypto from 'node:crypto';
export function scramVerifier(password){
 const salt=crypto.randomBytes(16),iterations=4096;
 const salted=crypto.pbkdf2Sync(password,salt,iterations,32,'sha256');
 const client=crypto.createHmac('sha256',salted).update('Client Key').digest();
 const stored=crypto.createHash('sha256').update(client).digest('base64');
 const server=crypto.createHmac('sha256',salted).update('Server Key').digest('base64');
 return `SCRAM-SHA-256$${iterations}:${salt.toString('base64')}$${stored}:${server}`;
}
