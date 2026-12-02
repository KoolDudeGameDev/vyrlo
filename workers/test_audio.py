import unittest,wave,pathlib,numpy as np
from workers.transcribe import load_audio,as_float
ROOT=pathlib.Path(__file__).resolve().parent.parent
class AudioContract(unittest.TestCase):
    def test_canonical_pcm_does_not_depend_on_pyav_file_decoder(self):
        p=ROOT/'.cache/tmp/audio-contract.wav';p.parent.mkdir(parents=True,exist_ok=True)
        with wave.open(str(p),'wb') as f:f.setnchannels(1);f.setsampwidth(2);f.setframerate(16000);f.writeframes((np.ones(1600)*16384).astype('<i2').tobytes())
        # Raw int16 samples (half the memory of float32 on long streams); windows are scaled to -1..1 by as_float.
        a=load_audio(p);self.assertEqual(a.shape,(1600,));self.assertEqual(a.dtype,np.int16);self.assertEqual(int(a[0]),16384)
        f=as_float(a[:10]);self.assertEqual(f.dtype,np.float32);self.assertAlmostEqual(float(f[0]),.5,places=4)
    def test_noncanonical_audio_is_rejected(self):
        p=ROOT/'.cache/tmp/audio-contract-bad.wav'
        with wave.open(str(p),'wb') as f:f.setnchannels(2);f.setsampwidth(2);f.setframerate(48000);f.writeframes(bytes(4800))
        with self.assertRaisesRegex(ValueError,'16 kHz mono'):load_audio(p)
if __name__=='__main__':unittest.main()
