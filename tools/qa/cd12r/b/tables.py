"""Render raw-derived BASE/floor tables for the no-runtime-change handoff."""
import argparse
import statistics
from common import *


def fmt(v):
    if v is None:return '—'
    if isinstance(v,float):return f'{v:.3f}'.rstrip('0').rstrip('.')
    return str(v)


def table(headers,rows):
    return '\n'.join(['| '+' | '.join(headers)+' |','| '+' | '.join(['---']*len(headers))+' |']+
                     ['| '+' | '.join(fmt(v) for v in row)+' |' for row in rows])+'\n'


def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--out',required=True);a=p.parse_args()
    base=read(OUT/'base-repro/summary.json.gz');assert len(base['harness'])==54 and len(base['headline'])==36
    proof=read(OUT/'cd12rb/floor-proof/closure.json');assert proof['pass']
    ab=read(OUT/'AB-base-repro-cd12r-floor.json.gz');assert ab['counts']=={'harness':54,'headline':36} and not ab['changes']
    names=['Centre','ĐBP','Cầu Đất'];lines=['## Ma trận BASE/floor mới đo',
      'BASE full66 được đo trong lượt này. `cd12r-floor` là alias có closure + spot proof, không phải lượt full thứ ba. '+
      'Runtime cuối không đổi byte; không có candidate AFTER hay cải thiện được tuyên bố. Mọi delta floor→BASE trong các bảng dưới bằng 0.\n']
    h=sorted(base['harness'],key=lambda r:(r['tier'],r['index']))
    lines.append(table(['Tier','Bubble','Tâm x,z','Max s','Episodes >120','Cycle samples','Safety','Recovered'],
        [[r['tier'],r['index'],','.join(fmt(x) for x in r['center']),r['max'],r['episodes'],r['cycleSamples'],r['safety'],r['recovered']] for r in h]))
    keys=['D1','D2','D3','D3s','D4','D5mean','D5p90','D5max','D6','D8','D7late','D7stopped29']
    n=sorted(base['headline'],key=lambda r:(r['minutes'],r['tier'],r['seed'],r['area']))
    lines+=['## Headline từng seed: BASE = floor',table(['Phút','Tier','Seed','Khu','Lock max','Ep >120','Cycles']+keys,
        [[r['minutes'],r['tier'],r['seed'],names[r['area']],r['lock']['max'],r['lock']['episodes'],r['lock']['cycleSamples']]+[r['D'].get(k) for k in keys] for r in n])]
    means=[]
    for minutes in [15,30]:
        for tier in [1,3]:
            for area in range(3):
                rs=[r for r in n if (r['minutes'],r['tier'],r['area'])==(minutes,tier,area)];assert len(rs)==3
                means.append([minutes,tier,names[area]]+[statistics.mean(r['D'][k] for r in rs) if all(k in r['D'] for r in rs) else None for k in keys])
    lines+=['## Trung bình D ba seed: BASE = floor',table(['Phút','Tier','Khu']+keys,means),
      'Không bù cell xấu bằng cell tốt. Tất cả 54 harness/36 headline scalars bằng floor; Centre (15,3,3,0) phải được check_gate xác nhận ≤45,80 s. '+
      'Đây là chứng nhận BASE và no-change, không phải nghiệm thu một sửa P.\n']
    Path(a.out).write_text('\n\n'.join(lines),encoding='utf-8')


if __name__=='__main__':main()
