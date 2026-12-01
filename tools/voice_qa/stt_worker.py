"""Persistent local recognition worker. Protocol on stdout; diagnostics on stderr."""
import argparse
import contextlib
import hashlib
import json
import os
import sys
import time


def emit(value):
    sys.stdout.write(json.dumps(value, ensure_ascii=False, allow_nan=False) + '\n')
    sys.stdout.flush()


def peak_ram_bytes():
    try:
        if os.name == 'nt':
            import ctypes
            from ctypes import wintypes
            class Counters(ctypes.Structure):
                _fields_ = [('cb', wintypes.DWORD), ('PageFaultCount', wintypes.DWORD), ('PeakWorkingSetSize', ctypes.c_size_t), ('WorkingSetSize', ctypes.c_size_t), ('QuotaPeakPagedPoolUsage', ctypes.c_size_t), ('QuotaPagedPoolUsage', ctypes.c_size_t), ('QuotaPeakNonPagedPoolUsage', ctypes.c_size_t), ('QuotaNonPagedPoolUsage', ctypes.c_size_t), ('PagefileUsage', ctypes.c_size_t), ('PeakPagefileUsage', ctypes.c_size_t)]
            counters = Counters()
            counters.cb = ctypes.sizeof(counters)
            if not ctypes.windll.psapi.GetProcessMemoryInfo(ctypes.windll.kernel32.GetCurrentProcess(), ctypes.byref(counters), counters.cb):
                return None
            return int(counters.PeakWorkingSetSize)
        import resource
        return int(resource.getrusage(resource.RUSAGE_SELF).ru_maxrss * (1 if sys.platform == 'darwin' else 1024))
    except Exception:
        return None


def main():
    p = argparse.ArgumentParser()
    p.add_argument('--model', required=True)
    p.add_argument('--model-dir', required=True)
    p.add_argument('--device', choices=['cpu', 'cuda'], required=True)
    p.add_argument('--compute-type', required=True)
    p.add_argument('--dll-dir', action='append', default=[])
    p.add_argument('--threads', type=int, required=True)
    args = p.parse_args()
    handles = []
    try:
        if args.device == 'cpu' and os.name == 'nt':
            import ctypes
            if not ctypes.windll.kernel32.SetPriorityClass(ctypes.windll.kernel32.GetCurrentProcess(), 0x40):
                raise RuntimeError('Cannot set Idle priority')
        if args.device == 'cpu' and args.threads != 2:
            raise ValueError('CPU secondary requires two threads')
        for directory in args.dll_dir:
            if not os.path.isabs(directory) or not os.path.isdir(directory):
                raise ValueError('Invalid DLL directory')
            if hasattr(os, 'add_dll_directory'):
                handles.append(os.add_dll_directory(directory))
        started = time.monotonic()
        with contextlib.redirect_stdout(sys.stderr):
            from faster_whisper import WhisperModel
            model = WhisperModel(args.model_dir, device=args.device,
                                 compute_type=args.compute_type, cpu_threads=args.threads,
                                 local_files_only=True)
        emit({'type': 'ready', 'ok': True, 'model': args.model,
              'device': args.device, 'computeType': args.compute_type,
              'loadSec': time.monotonic() - started, 'peakRamBytes': peak_ram_bytes()})
    except Exception as exc:
        emit({'type': 'ready', 'ok': False, 'error': {'code': 'startup', 'message': str(exc)}})
        return 1
    for raw in sys.stdin:
        identity = {'requestId': None, 'lineId': None, 'take': None, 'audioSha256': None}
        started = time.monotonic()
        try:
            request = json.loads(raw)
            if not isinstance(request, dict):
                raise ValueError('Request must be object')
            identity = {key: request.get(key) for key in identity}
            if any(identity[key] is None for key in identity) or not isinstance(request.get('audioFile'), str):
                raise ValueError('Missing request identity/audioFile')
            if set(request) != set(identity) | {'audioFile'}:
                raise ValueError('Unexpected request fields')
            digest = hashlib.sha256()
            with open(request['audioFile'], 'rb') as audio:
                while True:
                    block = audio.read(1024 * 1024)
                    if not block:
                        break
                    digest.update(block)
            if digest.hexdigest() != identity['audioSha256']:
                raise ValueError('Audio hash mismatch')
            with contextlib.redirect_stdout(sys.stderr):
                segments, info = model.transcribe(request['audioFile'], language='vi', beam_size=5,
                                                  vad_filter=False, condition_on_previous_text=False,
                                                  word_timestamps=True)
                out = []
                words = []
                for segment in segments:
                    item = {key: getattr(segment, key, None) for key in
                            ['start', 'end', 'text', 'avg_logprob', 'no_speech_prob']}
                    item['words'] = [{key: getattr(word, key, None) for key in
                                     ['start', 'end', 'word', 'probability']}
                                    for word in (getattr(segment, 'words', None) or [])]
                    words.extend(item['words'])
                    out.append(item)
            emit({**identity, 'ok': True, 'text': ''.join(s['text'] or '' for s in out),
                  'words': words, 'segments': out,
                  'avg_logprob': sum(s['avg_logprob'] or 0 for s in out) / len(out) if out else None,
                  'no_speech_prob': max((s['no_speech_prob'] or 0 for s in out), default=None),
                  'elapsedSec': time.monotonic() - started, 'peakRamBytes': peak_ram_bytes()})
        except Exception as exc:
            emit({**identity, 'ok': False, 'error': {'code': 'request', 'message': str(exc)},
                  'elapsedSec': time.monotonic() - started, 'peakRamBytes': peak_ram_bytes()})
    return 0


if __name__ == '__main__':
    sys.exit(main())
