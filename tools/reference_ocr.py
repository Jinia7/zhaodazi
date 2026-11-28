import asyncio
from PIL import Image
import winrt.windows.storage as storage
import winrt.windows.graphics.imaging as imaging
import winrt.windows.media.ocr as ocr
import winrt.windows.globalization as globalization
async def main():
    source=r'D:\123\屏幕截图 2026-11-28 234100.png'
    dest=r'C:\Users\Lenovo\WorkBuddy\2026-11-27-19-39-49\outputs\reference_ocr_scaled.png'
    im=Image.open(source); im.resize((868,1824)).save(dest)
    f=await storage.StorageFile.get_file_from_path_async(dest)
    stream=await f.open_async(storage.FileAccessMode.READ)
    decoder=await imaging.BitmapDecoder.create_async(stream)
    bitmap=await decoder.get_software_bitmap_async()
    engine=ocr.OcrEngine.try_create_from_language(globalization.Language('en-US'))
    result=await engine.recognize_async(bitmap)
    for line in result.lines:
        print(round(line.words[0].bounding_rect.y/4),line.text)
# Extra contrast passes preserve local processing only.
async def inspect():
    import numpy as np
    im=Image.open(r'D:\123\屏幕截图 2026-11-28 234100.png').convert('RGB')
    print('LANGUAGES', [x.language_tag for x in ocr.OcrEngine.available_recognizer_languages])
    engine=ocr.OcrEngine.try_create_from_language(globalization.Language('en-US'))
    for index,(y0,y1,bg) in enumerate([(25,89,(249,245,239)),(89,153,(253,99,90)),(153,218,(255,206,0)),(218,282,(254,160,0)),(282,350,(52,134,245)),(350,417,(205,182,226))]):
        a=np.array(im.crop((25,y0,197,y1))).astype(float)
        lum=a.mean(axis=2)
        for kind in ['original','dark','light']:
            if kind=='original': crop=Image.fromarray(a.astype('uint8'))
            else:
                mask=lum<90 if kind=='dark' else lum>220
                crop=Image.fromarray(np.where(mask,0,255).astype('uint8')).convert('RGB')
            dest=fr'C:\Users\Lenovo\WorkBuddy\2026-11-27-19-39-49\outputs\ocr_pass_{index}_{kind}.png'
            crop.resize((1032,(y1-y0)*6)).save(dest)
            f=await storage.StorageFile.get_file_from_path_async(dest)
            stream=await f.open_async(storage.FileAccessMode.READ)
            decoder=await imaging.BitmapDecoder.create_async(stream)
            bitmap=await decoder.get_software_bitmap_async()
            result=await engine.recognize_async(bitmap)
            print(index,kind,[(l.text,[(w.text,round(w.bounding_rect.x/6+25,1),round(w.bounding_rect.y/6+y0,1)) for w in l.words]) for l in result.lines])
    # Map pixels to a small text grid to locate text blocks versus image blocks.
    palette=[(249,245,239),(253,99,90),(255,206,0),(254,160,0),(52,134,245),(205,182,226)]
    for y in range(30,430,3):
        row=''
        for x in range(18,202,2):
            c=np.array(im.getpixel((x,y)))
            ds=[np.linalg.norm(c-np.array(p)) for p in palette]
            if min(ds)<28: ch=' .YOBP'[int(np.argmin(ds))]
            elif c.mean()<95: ch='#'
            elif c.mean()>225: ch='w'
            else: ch='+'
            row+=ch
        print(str(y).rjust(3),row)
asyncio.run(inspect())
