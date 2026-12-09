"use strict";
(() => {
  class HostSession extends JobHuntFiles.Session {
    constructor(config,request=globalThis.fetch.bind(globalThis)){
      super();this.config=config;this.request=request;this.remote=true;this.connectionStatus="connecting";
      const file=relative=>({getFile:async()=>{
        const response=await this.request(relative==='tracker.json'?'/api/tracker':'/api/file?'+new URLSearchParams({path:relative}),{cache:'no-store',credentials:'omit',headers:{'x-job-hunt-token':config.token}});
        if(!response.ok){let message='Could not read the saved job file.';try{message=(await response.json()).error||message;}catch{}throw new Error(message);}
        return new File([await response.arrayBuffer()],relative.split('/').at(-1),{type:response.headers.get('content-type')||'application/octet-stream'});
      }});
      const folder=prefix=>({name:config.workspaceName||'Job Hunt',getDirectoryHandle:async name=>folder(prefix+name+'/'),getFileHandle:async name=>file(prefix+name)});
      this.remoteDirectory=folder('');this.remoteHandle=file('tracker.json');
    }
    async refresh(){try{await super.openFile(this.remoteHandle,this.remoteDirectory,this.config.workspaceId);this.sourceMode='helper';this.connectionStatus='connected';return this.state;}catch(error){this.connectionStatus='disconnected';throw error;}}
    async mutate(action,payload,revision){
      const body={action,revision,baselineHash:await JobHuntFiles.hash(this.baseline),...payload};
      const response=await this.request('/api/change',{method:'POST',credentials:'omit',headers:{'content-type':'application/json','x-job-hunt-token':this.config.token},body:JSON.stringify(body)});
      const text=await response.text();let parsed;try{parsed=JSON.parse(text);}catch{throw new Error('The local helper returned an unreadable response. Refresh before retrying.');}
      if(!response.ok)throw Object.assign(new Error(parsed.error||'The edit could not be saved.'),{status:response.status});
      this.state=JobHuntFiles.validate(parsed);this.baseline=text;this.view=await JobHuntFiles.project(this.state,this.remoteDirectory);
      return{status:'saved',state:this.state};
    }
  }
  globalThis.JobHuntHostSession=HostSession;
})();
if(typeof module!=="undefined"&&module.exports)module.exports=globalThis.JobHuntHostSession;
