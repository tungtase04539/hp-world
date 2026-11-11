import {createHash} from 'node:crypto';
import {vnDay} from '../../../../js/shared/v2/clock.js';

const DAY_MS=86400000;
const SYSTEM='system:shop4_reclaim';

// The caller owns the account/shop transaction. Never open another transaction
// here: mail, reducer markers and sweep progress must either all commit or retry.
export async function writeShopInactivityNotice(q,notice,{lot,rules}){
 const {accountId,lotId,marker,key}=notice;
 const episode=/^([1-9][0-9]*):(open|played):(\d{4}-\d{2}-\d{2}):([0-9]+)$/.exec(key);
 const start=episode&&Date.parse(episode[3]+'T00:00:00+07:00');
 if(!episode||!Number.isFinite(start)||vnDay(start)!==episode[3]||
  lot.id!==lotId||lot.holder!==accountId||lot.claimSerial!==Number(episode[1])||
  !['front','stall'].includes(lot.kind)||marker!==Number(episode[4])||!rules.mailDays.includes(marker)||
  !Number.isSafeInteger(rules.reclaimDays)||rules.reclaimDays<=0)throw Error('invalid_shop_inactivity_notice');

 // SHA-256 custom UUID (version 8). Include the lot: reducer keys omit it.
 const bytes=createHash('sha256').update('nx100:'+accountId+':'+lotId+':'+key).digest().subarray(0,16);
 bytes[6]=(bytes[6]&0x0f)|0x80;bytes[8]=(bytes[8]&0x3f)|0x80;
 const hex=bytes.toString('hex'),id=[hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join('-');
 const vi=lot.kind==='front'?'Mặt tiền':'Sạp chợ',en=lot.kind==='front'?'Shop front':'Market stall';
 const remain=rules.reclaimDays-marker;
 const left=remain>0&&remain<=3?` (còn ${remain} ngày)`:'',leftEn=remain>0&&remain<=3?` (${remain} day${remain>1?'s':''} left)`:'';
 const reasonVi=episode[2]==='open'?'không có ngày mở bán':'không có ngày chơi';
 const reasonEn=episode[2]==='open'?'without an open day':'without a played day';
 const bodyVi=`${vi} đã ${marker} ngày thật ${reasonVi}. Sau ${rules.reclaimDays} ngày thật cửa hàng sẽ bị thu hồi${left} và trả lô cho hàng chờ. Hãy mở bán hoặc vào chơi để giữ cửa hàng. Mặt tiền mua được hoàn đúng tiền mua đã ghi nhận; mặt tiền hoặc sạp thuê không có tiền mua để hoàn. Đồ trang trí và nguyên liệu về kho; tiền trong két vào ví.`;
 const bodyEn=`${en} has gone ${marker} real days ${reasonEn}. After ${rules.reclaimDays} real days the shop is reclaimed and the lot returns to the queue${leftEn}. A purchased front refunds its recorded purchase; a rented front or stall has no purchase refund. Decor and stock return to storage; till money returns to the wallet.`;
 await q.query(`INSERT INTO game.mail_campaign
  (id,subject_vi,subject_en,body_vi,body_en,attachment,audience,expires_at,state,prepared_by,approved_by,sent_at)
  VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10,now()) ON CONFLICT (id) DO NOTHING`,
 [id,`${vi}: cảnh báo ngày ${marker}`,`${en}: day ${marker} inactivity warning`,bodyVi,bodyEn,
  JSON.stringify([]),JSON.stringify({kind:'accounts',ids:[accountId]}),new Date(start+rules.reclaimDays*DAY_MS),'sent',SYSTEM]);
 await q.query("INSERT INTO game.mail_receipt(campaign_id,account_id) SELECT $1,id FROM accounts WHERE id=$2 AND status='active' ON CONFLICT DO NOTHING",[id,accountId]);
 return id;
}
