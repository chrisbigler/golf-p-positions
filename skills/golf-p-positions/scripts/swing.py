#!/usr/bin/env python3
"""Deterministic helpers for the golf-p-positions agent skill."""
import argparse
import json
import math
import subprocess
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter


def run(args, capture=False):
    return subprocess.run(args, check=True, text=True, capture_output=capture)


def fresh(path):
    path.mkdir(parents=True, exist_ok=True)
    if any(path.iterdir()):
        raise SystemExit(f'Use an empty output directory: {path}')


def font(size):
    try:
        return ImageFont.truetype('DejaVuSans-Bold.ttf', size)
    except OSError:
        return ImageFont.load_default(size=size)


def prepare(video, work):
    fresh(work)
    frames = work / 'frames'
    frames.mkdir()
    probe = json.loads(run(['ffprobe','-v','error','-select_streams','v:0',
        '-show_streams','-show_format','-show_frames','-show_entries',
        'stream=width,height,avg_frame_rate,r_frame_rate:format=duration:frame=best_effort_timestamp_time',
        '-of','json',str(video)], True).stdout)
    run(['ffmpeg','-hide_banner','-loglevel','error','-i',str(video),'-map','0:v:0',
         '-fps_mode','passthrough','-start_number','1',str(frames/'frame_%06d.png')])
    files = sorted(frames.glob('frame_*.png'))
    if not files:
        raise SystemExit('No decoded video frames.')
    timestamps = [f.get('best_effort_timestamp_time') for f in probe.get('frames', [])]
    # Avoid mislabeling if the decoder and probe do not agree on frame count.
    aligned = len(timestamps) == len(files)
    rows = [{'index':i+1, 'file':str(p.relative_to(work)),
             'timestamp_seconds':float(timestamps[i]) if aligned and timestamps[i] not in (None,'N/A') else None}
            for i,p in enumerate(files)]
    with Image.open(files[0]) as first:
        size = first.size
    manifest = {'source':str(video.resolve()), 'stream':probe['streams'][0],
                'duration_seconds':probe.get('format',{}).get('duration'),
                'decoded_size':list(size),'frame_count':len(files),'frames':rows}
    (work/'manifest.json').write_text(json.dumps(manifest,indent=2))
    cols, per_page, tw, band = 5, 30, 180, 28
    th = round(tw*size[1]/size[0])
    for start in range(0,len(files),per_page):
        page = files[start:start+per_page]
        sheet = Image.new('RGB',(cols*tw,math.ceil(len(page)/cols)*(th+band)), '#20252a')
        d = ImageDraw.Draw(sheet)
        for j,p in enumerate(page):
            x,y = j%cols*tw,j//cols*(th+band)
            with Image.open(p) as frame:
                thumb = frame.convert('RGB')
                thumb.thumbnail((tw,th),Image.Resampling.LANCZOS)
                sheet.paste(thumb,(x+(tw-thumb.width)//2,y+band+(th-thumb.height)//2))
            d.text((x+6,y+3),f'{start+j+1:04d}',font=font(19),fill='white')
        sheet.save(work/f'contact_{start//per_page+1:03d}.jpg',quality=93,subsampling=0)
    print(f'Decoded {len(files)} frames. Inspect numbered contact sheets in {work}.')


def collage(files, tile_width, square):
    """Two-column, five-row P1-P10 grid. Used by export and lines."""
    with Image.open(files[0]) as first:
        size=first.size
    th=tile_width if square else round(tile_width*size[1]/size[0])
    gutter=6
    grid=Image.new('RGB',(2*tile_width+gutter,5*th+4*gutter),'#121212')
    d=ImageDraw.Draw(grid)
    for i in range(10):
        with Image.open(files[i]) as frame:
            tile=frame.convert('RGB')
        if square:
            side=min(tile.size); l=(tile.width-side)//2; t=(tile.height-side)//2
            tile=tile.crop((l,t,l+side,t+side))
        tile=tile.resize((tile_width,th),Image.Resampling.LANCZOS)
        x,y=i%2*(tile_width+gutter),i//2*(th+gutter)
        grid.paste(tile,(x,y))
        d.text((x+round(tile_width*.03),y+round(tile_width*.02)),f'P{i+1}',font=font(max(16,round(tile_width*.07))),fill='white',stroke_width=2,stroke_fill='#121212')
    return grid


def export(work, selection, out, crop, scale, tile_width, square):
    m=json.loads((work/'manifest.json').read_text())
    selections=json.loads(selection.read_text())
    keys=[f'P{i}' for i in range(1,11)]
    if set(selections)!=set(keys):
        raise SystemExit('Selections must contain exactly P1 through P10.')
    indices=[selections[k] for k in keys]
    if any(type(n) is not int or not 1<=n<=m['frame_count'] for n in indices) or any(a>=b for a,b in zip(indices,indices[1:])):
        raise SystemExit('Frame indices must be valid integers in strictly increasing order.')
    width,height=m['decoded_size']
    if crop and not (0<=crop[0]<crop[2]<=width and 0<=crop[1]<crop[3]<=height):
        raise SystemExit('Crop outside source image or empty.')
    if scale<1 or tile_width<100:
        raise SystemExit('Scale must be >=1 and tile width >=100.')
    fresh(out)
    chosen=[]
    for i,n in enumerate(indices,1):
        rec=m['frames'][n-1]
        with Image.open(work/rec['file']) as frame:
            im=frame.convert('RGB')
        if im.size!=(width,height):
            raise SystemExit('Video has changing frame sizes; normalize source first.')
        if crop: im=im.crop(crop)
        im=im.resize((im.width*scale,im.height*scale),Image.Resampling.LANCZOS)
        im=im.filter(ImageFilter.UnsharpMask(radius=2.0,percent=115,threshold=3))
        file=out/f'P{i:02d}.jpg'
        im.save(file,quality=97,subsampling=0,optimize=True)
        chosen.append({'position':f'P{i}','frame':n,'timestamp_seconds':rec['timestamp_seconds'],'file':file.name})
    size=im.size
    grid=collage([out/f'P{i:02d}.jpg' for i in range(1,11)],tile_width,square)
    grid.save(out/'P1-P10.jpg',quality=95,subsampling=0,optimize=True)
    (out/'selection_manifest.json').write_text(json.dumps({'source':m['source'],'source_size':[width,height],
        'crop':crop,'scale':scale,'image_size':list(size),'collage_size':list(grid.size),'positions':chosen},indent=2))
    print(f'Exported 10 JPEGs at {size[0]}x{size[1]} and collage {grid.width}x{grid.height}.')


def lines(out, view, ball, shaft, tile_width, square):
    """Measure plane lines on P1 and draw the same lines on all ten exported frames."""
    import plane_lines
    files=[out/f'P{i:02d}.jpg' for i in range(1,11)]
    missing=[f.name for f in files if not f.exists()]
    if missing:
        raise SystemExit(f'Run export first; missing {", ".join(missing)} in {out}.')
    dest=out/'plane-lines'
    fresh(dest)
    m=plane_lines.measure_p1(files[0],view,ball,shaft)
    drawn=[]
    for f in files:
        with Image.open(f) as im:
            if list(im.size)!=m['image_size']:
                raise SystemExit('Exported frames differ in size; re-export with one common crop.')
            plane_lines.draw(im,m).save(dest/f.name,quality=95,subsampling=0,optimize=True)
        drawn.append(dest/f.name)
    with Image.open(files[0]) as im:
        plane_lines.draw_detection(im,m).save(dest/'P01-detection.jpg',quality=90)
    collage(drawn,tile_width,square).save(dest/'P1-P10-plane-lines.jpg',quality=95,subsampling=0,optimize=True)
    (dest/'lines.json').write_text(json.dumps(m,indent=2))
    print(f'Drew {m["view"]} lines on 10 frames in {dest}.')
    for w in m['warnings']:
        print('WARNING:',w)


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    sub=parser.add_subparsers(dest='command',required=True)
    p=sub.add_parser('prepare'); p.add_argument('video',type=Path); p.add_argument('work',type=Path)
    p=sub.add_parser('export'); p.add_argument('work',type=Path); p.add_argument('selections',type=Path); p.add_argument('out',type=Path)
    p.add_argument('--crop',type=int,nargs=4); p.add_argument('--scale',type=int,default=3)
    p.add_argument('--grid-tile-width',type=int,default=816); p.add_argument('--square-grid',action='store_true')
    p=sub.add_parser('lines',help='draw plane lines measured at P1 on all ten exported frames')
    p.add_argument('out',type=Path,help='the export output directory')
    p.add_argument('--view',choices=['auto','down-the-line','face-on'],default='auto')
    p.add_argument('--ball',type=float,nargs=2,metavar=('X','Y'),help='ball position in P01.jpg pixels')
    p.add_argument('--shaft',type=float,nargs=4,metavar=('X1','Y1','X2','Y2'),help='two points on the shaft in P01.jpg pixels')
    p.add_argument('--grid-tile-width',type=int,default=816); p.add_argument('--square-grid',action='store_true')
    a=parser.parse_args()
    if a.command=='prepare': prepare(a.video,a.work)
    elif a.command=='export': export(a.work,a.selections,a.out,a.crop,a.scale,a.grid_tile_width,a.square_grid)
    else: lines(a.out,a.view,a.ball,a.shaft,a.grid_tile_width,a.square_grid)

if __name__=='__main__': main()
