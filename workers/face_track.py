"""Sample a clip with MediaPipe, choose a dominant face, and smooth its horizontal center."""
import os,pathlib,argparse,json,math
ROOT=pathlib.Path(__file__).resolve().parent.parent
os.environ['MPLCONFIGDIR']=str(ROOT/'.cache/matplotlib');os.environ['TFHUB_CACHE_DIR']=str(ROOT/'.cache/tfhub')

def square_tiles(w,h):
    """Overlapping squares (x, y, size) across the frame: start, middle and end of the long side.
    BlazeFace squeezes its input to a small square, so a whole 16:9 stream frame leaves a facecam face too small to find
    (a reaction stream's cam face was missed in every sample from 405 to 420 s; each square finds it at 0.8-0.9)."""
    s=min(w,h);spare=max(w,h)-s
    if spare<=0:return [(0,0,s)]
    return [(p,0,s) if w>h else (0,p,s) for p in (0,spare//2,spare)]

def find_faces(w,h,detect_tile):
    """Faces as (left, top, width, height, score), 0-1 of the whole frame. detect_tile(x, y, size) returns boxes 0-1 of
    that square. A face seen by two overlapping squares counts once, with its higher score."""
    found=[]
    for x,y,s in square_tiles(w,h):
        for bx,by,bw,bh,score in detect_tile(x,y,s):found.append(((x+bx*s)/w,(y+by*s)/h,bw*s/w,bh*s/h,score))
    kept=[]
    for f in sorted(found,key=lambda f:-f[4]):
        if all(overlap(f,k)<.3 for k in kept):kept.append(f)
    return kept

def overlap(a,b):
    """Intersection over union of two (left, top, width, height, ...) boxes."""
    iw=max(0,min(a[0]+a[2],b[0]+b[2])-max(a[0],b[0]));ih=max(0,min(a[1]+a[3],b[1]+b[3])-max(a[1],b[1]));inter=iw*ih
    return inter/max(1e-9,a[2]*a[3]+b[2]*b[3]-inter)

SWITCH_AFTER=4  # samples (1.6 s) the followed face must be gone before another face is followed

def pick(faces,anchor,missed):
    """Which face to follow, as (face or None, anchor x, samples missed). faces are (area, x, score, left, right).
    The face near the followed one (anchor) while it is seen; another face only once the followed one has been gone
    SWITCH_AFTER samples in a row. Two cams in one stream (a reaction video) otherwise made the crop pan back and forth
    whenever the followed face was missed once, and a crop mid-pan cut a cam in half."""
    near=[f for f in faces if anchor is not None and abs(f[1]-anchor)<.12]
    if near:f=max(near);return f,f[1],0
    if not faces or (anchor is not None and missed+1<SWITCH_AFTER):return None,anchor,missed+1
    f=max(faces);return f,f[1],0

def main():
    ap=argparse.ArgumentParser();ap.add_argument('video');ap.add_argument('output');ap.add_argument('--start',type=float,required=True);ap.add_argument('--end',type=float,required=True);a=ap.parse_args()
    import cv2,mediapipe as mp,numpy as np
    from mediapipe.tasks import python
    from mediapipe.tasks.python import vision
    model=ROOT/'.cache/models/face/blaze_face_short_range.tflite'
    if not model.exists():raise RuntimeError('Face model missing; run npm run setup:faces or use center framing')
    cap=cv2.VideoCapture(a.video)
    if not cap.isOpened():raise RuntimeError('Cannot open the source for face sampling')
    width=int(cap.get(cv2.CAP_PROP_FRAME_WIDTH));height=int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT))
    options=vision.FaceDetectorOptions(base_options=python.BaseOptions(model_asset_path=str(model)),running_mode=vision.RunningMode.IMAGE,min_detection_confidence=.5)
    samples=[];previous=.5;found=0;last_found=a.start-10;time=a.start;frame_no=0;anchor=None;missed=0
    with vision.FaceDetector.create_from_options(options) as detector:
        while time<=a.end+.001:
            cap.set(cv2.CAP_PROP_POS_MSEC,time*1000);ok,frame=cap.read()
            if not ok:break
            h,w=frame.shape[:2]
            def detect_tile(x,y,s):
                tile=cv2.resize(frame[y:y+s,x:x+s],(320,320));image=mp.Image(image_format=mp.ImageFormat.SRGB,data=np.ascontiguousarray(cv2.cvtColor(tile,cv2.COLOR_BGR2RGB)))
                return [(d.bounding_box.origin_x/320,d.bounding_box.origin_y/320,d.bounding_box.width/320,d.bounding_box.height/320,float(d.categories[0].score)) for d in detector.detect(image).detections]
            faces=[]
            for left,top,fw,fh,score in find_faces(w,h,detect_tile):
                faces.append((fw*fh,left+fw/2,score,max(0,left),min(1,left+fw)))
            box=None;face,anchor,missed=pick(faces,anchor,missed)
            if face:
                _,target,confidence,left,right=face;last_found=time;found+=1;box=(round(left,5),round(right,5))
            else:target=previous if time-last_found<1.5 else .5;confidence=0
            target=max(.03,min(.97,target));delta=max(-.13,min(.13,(target-previous)*.5));previous=max(0,min(1,previous+delta))
            # centerX is the old causal estimate; rawX/left/right let the renderer smooth with look-ahead and keep the face box in frame.
            sample={'time':round(time,4),'centerX':round(previous,5),'confidence':round(confidence,4),'faces':len(faces)}
            if box:sample.update({'rawX':round(target,5),'left':box[0],'right':box[1]})
            samples.append(sample)
            frame_no+=1
            if frame_no%10==0:print(json.dumps({'stage':'framing','progress':(time-a.start)/max(.01,a.end-a.start)}),flush=True)
            time+=.4
    cap.release();pathlib.Path(a.output).write_text(json.dumps({'samples':samples,'detectedSamples':found,'totalSamples':len(samples),'fallback':found==0,'width':width,'height':height,'model':'BlazeFace short-range / MediaPipe'},indent=2),encoding='utf-8')
    print(json.dumps({'stage':'framing','progress':1,'detectedSamples':found}),flush=True)
if __name__=='__main__':main()
