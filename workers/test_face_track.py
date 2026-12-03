"""Face follow sampling pieces (no model or video needed). Run: python -m unittest workers.test_face_track"""
import unittest
from workers import face_track as T

class Tiles(unittest.TestCase):
    def test_wide_frames_are_read_as_three_overlapping_squares(self):
        # BlazeFace squeezes its input to a small square: a whole 16:9 stream frame makes a facecam face too small to find.
        self.assertEqual(T.square_tiles(1920,1080),[(0,0,1080),(420,0,1080),(840,0,1080)])
        self.assertEqual(T.square_tiles(1080,1920),[(0,0,1080),(0,420,1080),(0,840,1080)])
        self.assertEqual(T.square_tiles(1080,1080),[(0,0,1080)])

    def test_tile_boxes_map_to_the_whole_frame_and_a_face_in_two_tiles_counts_once(self):
        # The same face (frame x 1600-1720) seen by the middle and right tiles, plus a face only the left tile sees.
        seen={420:[((1600-420)/1080,.30,120/1080,.12,.70)],840:[((1600-840)/1080,.30,120/1080,.12,.88)],0:[(200/1080,.10,90/1080,.09,.65)]}
        faces=T.find_faces(1920,1080,lambda x,y,s:seen[x])
        self.assertEqual(len(faces),2)
        cam=max(faces,key=lambda f:f[0])
        self.assertAlmostEqual(cam[0],1600/1920,places=4);self.assertAlmostEqual(cam[2],120/1920,places=4);self.assertAlmostEqual(cam[1],.30,places=4)
        self.assertEqual(cam[4],.88,'the stronger of the two sightings is kept')
        self.assertAlmostEqual(min(faces)[0],200/1920,places=4)

class Pick(unittest.TestCase):
    def test_two_cams_do_not_make_the_crop_jump_when_the_followed_face_is_missed_once(self):
        # A reaction stream: the streamer's cam face at x .15, the reactor's at .86. Faces are (area, x, score, left, right).
        streamer,reactor=(.006,.15,.7,.13,.17),(.007,.86,.9,.83,.89)
        face,anchor,missed=T.pick([streamer,reactor],None,0);self.assertEqual(face,reactor,'the biggest face to start')
        face,anchor,missed=T.pick([streamer,reactor],.15,0);self.assertEqual(face,streamer,'the followed face while it is seen')
        for k in range(T.SWITCH_AFTER-1):
            face,anchor,missed=T.pick([reactor],anchor,missed)
            self.assertIsNone(face,'holds while the followed face is briefly missed');self.assertEqual(anchor,.15)
        face,anchor,missed=T.pick([reactor],anchor,missed);self.assertEqual(face,reactor,'switches once it has been gone 1.6 s');self.assertEqual(anchor,.86)

    def test_no_face_at_all_counts_as_missed(self):
        face,anchor,missed=T.pick([],.5,0);self.assertIsNone(face);self.assertEqual((anchor,missed),(.5,1))

if __name__=='__main__':unittest.main()
