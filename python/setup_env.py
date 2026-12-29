from secrets import token_hex
with open(".env","x") as f:
    for name in ("DB","STORE","CH","DASH"):
        print(name+"_SECRET="+token_hex(24),file=f)
