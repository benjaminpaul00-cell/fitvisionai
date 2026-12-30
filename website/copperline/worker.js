onmessage=async ({data})=>{
 try{
 importScripts(data.lib)
 const buf=data.buf
 const file=MP4Box.createFile()
 file.onError=e=>postMessage({error:String(e)})
 file.onReady=info=>{
 const track=info.videoTracks[0], n=track.nb_samples, fps=n*track.timescale/track.duration
 postMessage({meta:true,n,fps})
 const ds=new DataStream(undefined,0,DataStream.BIG_ENDIAN)
 file.getTrackById(track.id).mdia.minf.stbl.stsd.entries[0].avcC.write(ds)
 const surface=new OffscreenCanvas(1280,720),ctx=surface.getContext('2d',{alpha:false})
 const fail=e=>postMessage({error:String(e)})
 let count=0, queue=[]
 const decoder=new VideoDecoder({error:fail,output:frame=>{
 const i=count++
 ctx.drawImage(frame,0,0,1280,720);frame.close()
 const job=surface.convertToBlob({type:'image/jpeg',quality:.86}).then(blob=>postMessage({i,blob})).catch(fail)
 queue.push(job)
 }})
 decoder.configure({codec:track.codec,codedWidth:track.video.width,codedHeight:track.video.height,description:ds.buffer.slice(8)})
 file.onSamples=async(id,user,samples)=>{
 try{
 for(const sample of samples){
 decoder.decode(new EncodedVideoChunk({type:sample.is_sync?'key':'delta',timestamp:Math.round(sample.cts*1e6/sample.timescale),data:sample.data}))
 if(decoder.decodeQueueSize>12)await new Promise(r=>decoder.addEventListener('dequeue',r,{once:true}))
 if(queue.length>=10)await queue.shift()
 }
 await decoder.flush();await Promise.all(queue);decoder.close();postMessage({done:true,count})
 }catch(e){fail(e)}
 }
 file.setExtractionOptions(track.id,null,{nbSamples:1e6});file.start()
 }
 buf.fileStart=0;file.appendBuffer(buf);file.flush()
 }catch(e){postMessage({error:String(e)})}
}
