from render import *; import vithangor as vt
from geo import *
m = vt.build(); reset(); add_tris([t for t in m.tris if t[2] == 'plinth' or t[2].startswith('ring_')]); portrait_lights(); camera((0, -6.8, 1.28), (0, 0, .80), 36 * float(np.hypot(6.8, .48)) / 3.03); shoot('out/s_basamento.png', 1300, round(1300 * 2.95 / 3.03), 64, True)
