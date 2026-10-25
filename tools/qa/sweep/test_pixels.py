import unittest
from PIL import Image, ImageDraw
from analyze import metrics

class PixelChecks(unittest.TestCase):
    def test_temporal_control(self):
        a=Image.new('RGB',(100,100),'gray');b=a.copy()
        ImageDraw.Draw(b).rectangle((20,40,60,80),fill='white')
        self.assertEqual(metrics(a,b,b)['excess'],0)
    def test_pink_and_micro(self):
        a=Image.new('RGB',(100,100),'gray');c=a.copy()
        ImageDraw.Draw(c).rectangle((10,40,70,80),fill=(255,0,255))
        self.assertGreater(metrics(c,c,c)['pink'],.1)
        self.assertGreater(metrics(a,a,c)['excess'],.1)
    def test_tonemapped_white_does_not_require_clipped_255(self):
        a=Image.new('RGB',(100,100),(230,232,234))
        m=metrics(a,a,a)
        self.assertEqual(m['white'],0)
        self.assertEqual(m['bright'],1)

if __name__=='__main__':unittest.main()
