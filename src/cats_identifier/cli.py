from __future__ import annotations
import argparse, json
from pathlib import Path
from cats_identifier.config import Settings
from cats_identifier.checkpoints import inspect_checkpoint
from cats_identifier.data.samples import SampleStore
from cats_identifier.data.splits import build_split_manifest
from cats_identifier.artifacts import ArtifactStore


def _latest_split(data_dir: Path) -> Path:
    files=sorted((data_dir/"splits").glob("*.json"))
    if not files: raise SystemExit("No split manifest. Run: cats-id dataset split")
    return files[-1]

def main(argv=None):
    parser=argparse.ArgumentParser(prog="cats-id")
    sub=parser.add_subparsers(dest="command",required=True)
    pserve=sub.add_parser("serve")
    pinspect=sub.add_parser("inspect-checkpoint"); pinspect.add_argument("path",type=Path)
    pdata=sub.add_parser("dataset"); dsub=pdata.add_subparsers(dest="dataset_command",required=True); psplit=dsub.add_parser("split"); psplit.add_argument("--seed",type=int,default=2026)
    pcand=sub.add_parser("candidates"); csub=pcand.add_subparsers(dest="candidate_command",required=True); csub.add_parser("list"); pap=csub.add_parser("approve");pap.add_argument("sample_id");pap.add_argument("--label",required=True,choices=["anthares","mao","pupuce"]); prj=csub.add_parser("reject");prj.add_argument("sample_id")
    ptrain=sub.add_parser("train"); ptrain.add_argument("--epochs",type=int,default=5);ptrain.add_argument("--batch-size",type=int,default=16);ptrain.add_argument("--lr",type=float,default=0.0003);ptrain.add_argument("--split",type=Path)
    peval=sub.add_parser("evaluate");peval.add_argument("run_id");peval.add_argument("--split",type=Path);peval.add_argument("--min-macro",type=float,default=.85);peval.add_argument("--allowable-drop",type=float,default=.01)
    pprom=sub.add_parser("promote");pprom.add_argument("run_id")
    args=parser.parse_args(argv); settings=Settings.from_env(); device=settings.resolved_device()
    if args.command=="inspect-checkpoint": print(json.dumps(inspect_checkpoint(args.path),indent=2));return
    if args.command=="serve":
        from cats_identifier.web.app import create_app
        app=create_app(settings); ssl=(str(settings.tls_cert),str(settings.tls_key)) if settings.tls_cert and settings.tls_key else None
        app.run(host=settings.host,port=settings.port,debug=False,use_reloader=False,ssl_context=ssl);return
    store=SampleStore(settings.data_dir)
    if args.command=="candidates":
        if args.candidate_command=="list": print(json.dumps([x.__dict__ for x in store.list_candidates()],indent=2));return
        if args.candidate_command=="approve": print(json.dumps(store.approve_candidate(args.sample_id,args.label).__dict__,indent=2));return
        store.reject_candidate(args.sample_id);print("rejected");return
    if args.command=="dataset":
        from datetime import datetime, UTC
        out=settings.data_dir/"splits"/(datetime.now(UTC).strftime("split-%Y%m%dT%H%M%SZ")+".json")
        m=build_split_manifest(settings.data_dir/"approved",out,seed=args.seed);print(out);print(json.dumps({k:len(v) for k,v in m["splits"].items()},indent=2));return
    artifacts=ArtifactStore(settings.artifacts_dir)
    split=getattr(args,"split",None) or _latest_split(settings.data_dir)
    active_paths=artifacts.active_paths()
    active_weights,active_metadata=active_paths if active_paths else (settings.classifier_weights,settings.classifier_metadata)
    if args.command=="train":
        from cats_identifier.training.train import train_resnet18
        run=train_resnet18(settings.data_dir/"approved",split,settings.artifacts_dir,active_weights,active_metadata,epochs=args.epochs,batch_size=args.batch_size,lr=args.lr,device=device);print(run);return
    if args.command=="evaluate":
        from cats_identifier.training.evaluate import evaluate_candidate
        print(json.dumps(evaluate_candidate(args.run_id,settings.artifacts_dir,settings.data_dir/"approved",split,active_weights if active_weights.exists() else None,active_metadata if active_metadata.exists() else None,device,args.min_macro,args.allowable_drop),indent=2));return
    if args.command=="promote": print(json.dumps(artifacts.promote(args.run_id),indent=2));return

if __name__ == "__main__":
    main()
