"""Install isolated model-test dependencies, never write the game repository."""
import os,subprocess,sys,venv,shutil,re
from pathlib import Path
HERE=Path(__file__).resolve().parent
def run(args):subprocess.run([str(x) for x in args],cwd=HERE,check=True)
def nvidia_ready():
    try:
        s=subprocess.check_output(["nvidia-smi","--query-gpu=driver_version","--format=csv,noheader"],text=True,stderr=subprocess.DEVNULL,timeout=10)
        versions=[tuple(map(int,m.split('.'))) for m in re.findall(r"\d+(?:\.\d+)+",s)]
        return bool(versions and max(versions)>=(560,76))
    except (OSError,ValueError,subprocess.SubprocessError):return False
def main():
    args=sys.argv[1:]
    if "--help" in args or "-h" in args:run([sys.executable,HERE/"stress-worker.py",*args]);return
    if sys.version_info[:2]!=(3,12):raise SystemExit("Install 64-bit Python 3.12 and invoke py -3.12")
    use_cuda="--cpu" not in args and nvidia_ready()
    backend="cu126" if use_cuda else "cpu"
    root=HERE/(".venv-stress-"+backend)
    exe=root/("Scripts/python.exe" if os.name=="nt" else "bin/python")
    if not exe.is_file():
        print(f"Creating Python 3.12 venv ({backend})...",flush=True);venv.EnvBuilder(with_pip=True).create(root)
    marker=root/"shlyuz-stress-install-0.1.1-2.8.0-2.0.0.txt"
    if not marker.exists():
        run([exe,"-m","pip","install","--upgrade","pip"])
        run([exe,"-m","pip","install","torch==2.8.0","torchaudio==2.8.0","--index-url","https://download.pytorch.org/whl/"+backend])
        run([exe,"-m","pip","install","qwen-tts==0.1.1","ruaccent==2.0.0","--constraint",HERE/"stress-constraints.txt"])
        run([exe,"-m","pip","check"])
        marker.write_text("verified installed by pip check\n",encoding="utf-8")
    # CUDA runtime probe before any model download.
    probe='import torch,importlib.metadata as m; assert torch.__version__.split("+")[0]=="2.8.0" and m.version("qwen-tts")=="0.1.1";print(torch.__version__,torch.cuda.is_available())'
    run([exe,"-c",probe])
    if not use_cuda and "--cpu" not in args:args.append("--cpu")
    if use_cuda:
        r=subprocess.run([exe,"-c","import torch;raise SystemExit(0 if torch.cuda.is_available() else 1)"])
        if r.returncode:raise SystemExit("CUDA unavailable in this venv. Rerun STRESS-TEST.cmd --cpu to use the isolated CPU venv.")
    run([exe,HERE/"stress-worker.py",*args])
if __name__=="__main__":main()
