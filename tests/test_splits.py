from cats_identifier.data.splits import build_split_manifest

def test_splits_are_disjoint_and_deterministic(tmp_path):
    approved=tmp_path/"approved"
    for label in ["anthares","mao","pupuce"]:
        d=approved/label;d.mkdir(parents=True)
        for i in range(20):(d/f"{i}.jpg").write_bytes(b"x")
    a=build_split_manifest(approved,tmp_path/"a.json",seed=42);b=build_split_manifest(approved,tmp_path/"b.json",seed=42)
    assert a["splits"]==b["splits"]
    sets=[{x["path"] for x in a["splits"][name]} for name in ["train","validation","test"]]
    assert not (sets[0]&sets[1] or sets[0]&sets[2] or sets[1]&sets[2])
    assert sum(map(len,sets))==60
