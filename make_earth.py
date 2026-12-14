# Usage: python3 make_earth.py earth.jpg   (2:1 equirectangular map, ideally 2048x1024)
import base64, sys
data = base64.b64encode(open(sys.argv[1], 'rb').read()).decode()
kind = 'png' if sys.argv[1].lower().endswith('.png') else 'jpeg'
open('earth_image.js', 'w').write(f"const EARTH_IMAGE = 'data:image/{kind};base64,{data}';\n")
print('Wrote earth_image.js')
