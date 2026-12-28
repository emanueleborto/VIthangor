s=open('stills.py').read(); i=s.index("fresh(); add_tris(m.tris, hide=allm[1:])"); j=s.index("for k in allm:"); exec(s[:i]+s[j:])
