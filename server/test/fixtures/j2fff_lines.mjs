import review from './j2ff_review_lines.mjs';
import { ADDRESS_STREET_NAMES } from '../../../js/shared/address_street_names.js';

export { review };
export const blockGroups = {
  F1: ['ở 12 bà triêu', 'ở 15 bà triêu', 'ở 12 bà triẹu', 'ở 12 bả triệu',
    'ở 7 anh dủng', 'ở 7 anh dụng', 'ở 7 anh dũnggg', 'ở 7 anh duũng', 'ở 7 anh dũg',
    'ở 15 chu văn ăn', 'ở 15 chu vawn an', 'ở 15 chư văn an', 'ở 15 chu vặn an',
    'ở 4 chi lắng', 'o 9 co jang', 'ở 45 ông ích khiêmm', 'ở 12 băc sơn',
    'ở 12 bà huyên thanh quan', 'ở 12 ông ích đương', 'ở 12 bắc câu',
    'ở 12 bà trieeuj', 'o 9 co bawcs', 'o 8 toos hieeuj',
    'o 5 laam van beenf', 'o 8 ddinh tieen hoangf', 'o 12 ddoong dda',
    'o 12 duwowngf quang hamf',
    'ở 15 chuw văn an', 'ở 15 chu vaan an', 'o 12 ba trieeus', 'o 12 ba trieeur',
    'o 12 ba trieeux', 'o 12 ba trieeuf', 'o 12 ba trieeujj'],
  F2: ['ở 30 trần phú', 'ở 30 tran phu', 'ở 9 trần phú', 'o 9 tran phu',
    'ở 8 tô hiệu', 'o 8 to hieu', 'nha 5 to hieu', 'ở 5 văn cao',
    'ở 6 trần nguyên hãn', 'ở 12 hai bà trưng', 'nhà e ở 12 hai bà trưng', 'o 12 hai ba trung'],
  F3: ['ở bảy anh dũng', 'o bay anh dung', 'ở mười lăm chu văn an', 'ở 7 Anh dũng',
    'nhà t ở 7 a dũng', 'o 45 o ich khiem', 'ở 7 anh_dũng',
    'ở 7 anh-dũng', 'ở 7 anh.dũng', 'ở 7 anh·dũng', 'ở 7 anh—dũng',
    'ở 7 anh*dũng', 'ở 7 anh|dũng', 'ở 12 h4i_b4_trung',
    'ở mười hai hai bà trưng', 'ở bảy trần phú', 'nhà số 7 anh dũng cảm',
    'ở 7 c giang', 'ở 7 c lăng', 'ở 7 b triệu', 'ở 7 b sơn', 'ở 7 ah dung', 'ở 7 a_dũng', 'N.G.Õ 45'],
  owner: review.must_block,
  variants: review.variants,
};

export const passGroups = {
  named_pass: review.named_pass, earlier18: review.earlier18, mine50: review.mine50,
  F1: ['ở 2 cô bác đang nghỉ', 'bác sơn tường nhà', 'ở 2 bác sơn tường',
    'ở 2 cô bâc đang nghỉ', 'ở 2 cô bắcxyz', 'ở 15 chư văn ăn', 'ở 15 chư van an'],
  // Full first words of real streets; quantities/household descriptions are not full street names.
  F2: ['ở 2 trần nhà', 'ở 3 tô phở', 'tầng 5 văn phòng', 'ở 2 hai bà',
    'ở 2 trần nhà thấp', 'nhà có 3 trần nhà', 'ở 3 tô bún', 'ở 2 tô cháo',
    'ở 2 tô cơm', 'nhà có 2 tô canh', 'ở 2 văn phòng', 'ở 3 văn bản',
    'ở 2 văn nghệ', 'ở 2 hai bà đang nghỉ', 'ở 2 hai anh', 'nhà có 2 ba lô',
    'ở 2 trần nhà màu trắng', 'ở 2 lê thê', 'ở 2 hàng xóm', 'ở 3 tô mì',
    'ở 2 cao quá', 'ở 2 tô hủ tiếu', 'ở 2 văn bằng', 'ở 2 văn chương',
    'ở 2 hai cô', 'ở 2 hai chú', 'ở 2 trần nhà mới sơn', 'ở 2 lý do',
    'ở 2 xuân về', 'ở 2 phan', 'ở 2 nguyễn', 'ở 2 đặng', 'ở 2 phùng'],
  F3: ['ở bảy anh em', 'nhà có ba anh em', 'o 2 a em', 'ở bảy cô bác',
    'ở mười lăm chu văn', 'ở bảy anh dungxyz', 'o 2 c em', 'o 2 o ban', 'o 2 b chau'],
  F5: ['nhà 3 anh dũng cảm', 'ở 2 anh dũng sĩ', 'ở 2 anh dũng cảm lắm',
    'ở 3 bà triệu phú', 'ở 2 cô giang hồ', 'ở 2 anh dũng mãnh', 'ở 2 cô giang sơn',
    'ở 2 Anh dũng cảm', 'ở bảy anh dũng cảm', 'o 2 a dung cam', 'ở 2 anh_dũng cảm'],
  count: ['nhà có 2 cô giang và hà', 'nhà có 2 bà lài và mai', 'nhà có 3 anh dũng'],
};

// Every title name with all five replacement tones and no tone (24 × 6 = 144).
// The reviewer supplied its 132-case count, not its generator. This larger matrix
// also exercises wrong tones and the four names that originally have no tone.
export const toneVariants = ADDRESS_STREET_NAMES.flatMap(([key, spellings]) => {
  if (!/^(anh|chi|chu|co|bac|ong|ba) /.test(key)) return [];
  return spellings.flatMap(s => ['', '\u0300', '\u0301', '\u0303', '\u0309', '\u0323'].map(tone => {
    const nfd = s.normalize('NFD');
    const changed = /[\u0300\u0301\u0303\u0309\u0323]/.test(nfd)
      ? nfd.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, tone)
      : nfd.replace(/([aeiouy])([^ ]*)$/, '$1' + tone + '$2');
    return 'ở 17 ' + changed.normalize('NFC');
  }));
});

// Exhaust every combination of original / tone-stripped / fully bare syllables.
export const mixedToneVariants = ADDRESS_STREET_NAMES.flatMap(([key, spellings]) => {
  if (!/^(anh|chi|chu|co|bac|ong|ba) /.test(key)) return [];
  return spellings.flatMap(s => s.split(' ').reduce((rows, w) => {
    const nfd = w.normalize('NFD');
    const forms = new Set([w, nfd.replace(/[\u0300\u0301\u0303\u0309\u0323]/g, '').normalize('NFC'),
      nfd.replace(/\p{M}/gu, '').replace(/đ/g, 'd')]);
    return rows.flatMap(row => [...forms].map(form => row + ' ' + form));
  }, ['ở 17']));
});

export const allLines = [...new Set([...Object.values(review).flat(), ...Object.values(blockGroups).flat(),
  ...Object.values(passGroups).flat(), ...toneVariants, ...mixedToneVariants])];
