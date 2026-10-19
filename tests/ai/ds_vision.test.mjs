// tests/ai/ds_vision.test.mjs — ảnh trong ds_min.chat (19/10): lá chắn chỉ quét PHẦN CHỮ, không quét base64; ảnh chỉ data: URL.
// Offline: mọi ca dừng ở lá chắn, trước khi đọc key / gọi mạng.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { chat, imagePart, messageText } from '../../tools/ai/ds_min.mjs';

delete process.env.HPW_OWNER_ALLOW_PRO;
const SECRET = 'TUNNEL_TOKEN=' + 'A'.repeat(24);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dsvis-'));
const jpg = path.join(tmp, 'a.jpg');
fs.writeFileSync(jpg, Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]));

test('imagePart: data URL đúng mime + base64 của tệp', () => {
  const p = imagePart(jpg);
  assert.equal(p.type, 'image_url');
  assert.ok(p.image_url.url.startsWith('data:image/jpeg;base64,'));
  assert.deepEqual(Buffer.from(p.image_url.url.split(',')[1], 'base64'), fs.readFileSync(jpg));
  const png = path.join(tmp, 'b.PNG'); fs.writeFileSync(png, 'x');
  assert.ok(imagePart(png).image_url.url.startsWith('data:image/png;base64,'));
});

test('imagePart: từ chối đuôi lạ và đường dẫn bị chặn', () => {
  const gif = path.join(tmp, 'c.gif'); fs.writeFileSync(gif, 'x');
  assert.throws(() => imagePart(gif), /chỉ nhận/);
  assert.throws(() => imagePart('C:/Users/Admin/.deepseek/key.png'), /lá chắn/);
});

test('messageText: chỉ lấy phần chữ, bỏ base64', () => {
  const big = { type: 'image_url', image_url: { url: 'data:image/jpeg;base64,' + 'QUJD'.repeat(50000) } };
  const t = messageText({ role: 'user', content: [{ type: 'text', text: 'xin chào' }, big, { type: 'text', text: 'hai' }] });
  assert.equal(t, 'xin chào\nhai');
  assert.equal(messageText({ role: 'user', content: 'chuỗi' }), 'chuỗi');
});

test('chat: bí mật trong PHẦN CHỮ của tin nhiều phần vẫn bị chặn (trước mạng)', async () => {
  await assert.rejects(chat({ messages: [{ role: 'user', content: [imagePart(jpg), { type: 'text', text: 'xem ' + SECRET }] }] }), /lá chắn/);
});

test('chat: ảnh URL ngoài / không phải base64 bị từ chối (trước mạng)', async () => {
  for (const url of ['https://example.com/a.jpg', 'data:image/jpeg;base64,abc def', 'data:text/html;base64,QUJD'])
    await assert.rejects(chat({ messages: [{ role: 'user', content: [{ type: 'image_url', image_url: { url } }] }] }), /lá chắn/);
});

test('chat: mô hình khác flash vẫn bị chặn với tin có ảnh', async () => {
  await assert.rejects(chat({ model: 'deepseek-v4-pro', messages: [{ role: 'user', content: [imagePart(jpg)] }] }), /chỉ dùng deepseek-flash/);
});
