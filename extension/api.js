/*! @preserve Canvas Harness original creator: Flzsh. Project: org.flzsh.canvas-harness. Third-party components retain their respective attribution. */
// Assignment-group loading adapted from Gary Wu's pull requests.
if(typeof module==='object'&&module.exports&&!globalThis.ReserveSite)require('./site.js');
(function (root) {
  'use strict';
  class CanvasError extends Error { constructor(message, code = 'network') { super(message); this.name = 'CanvasError'; this.code = code; } }
  // "Not signed in" answers (Canvas's 401, a page where JSON was asked for, a profile without an id) carry signedOut, so
  // the page start can tell them from an account that changed: right after a sign-in they can pass (content.js).
  const signedOutError = message => Object.assign(new CanvasError(message, 'auth'), {signedOut: true});
  // Canvas may throttle with a 403 rate-limit response or a 429.
  // Wait and retry those twice before reporting them; other errors fail at once.
  const throttleRetries = [1000, 4000];
  function waitForRetry(ms, signal) {
    return new Promise(resolve => {
      const finish = () => { clearTimeout(timer); signal?.removeEventListener('abort', finish); resolve(); };
      const timer = setTimeout(finish, ms);
      signal?.addEventListener('abort', finish, {once:true});
      if (signal?.aborted) finish();
    });
  }
  // Canvas counts a read of one page, or of one assignment, as the student having viewed it (wiki_pages_api#show and
  // assignments#show in its public source): the teacher sees it in the course's access report, and it ticks a module's "View"
  // off and may open the next module. So only what the student opens is read that way (`opened`). For the rest an assignment
  // comes from the list, and a page's words from its newest revision: neither is counted. A page that a module still asks the
  // student to view is left to them all the same. A course file is viewed when it is downloaded (files#show): the same holds.
  const itemsOf = (modules, type) => (Array.isArray(modules) ? modules : []).flatMap(m => Array.isArray(m?.items) ? m.items : [])
    .filter(it => it?.type === type);
  const toView = it => it.completion_requirement?.type === 'must_view' && it.completion_requirement.completed !== true;
  const pagesToView = modules => new Set(itemsOf(modules, 'Page').filter(toView).map(it => String(it.page_url || '')).filter(Boolean));
  // pages, files: the ones left to the student. shown: each page of the modules by its name of today, with its title and what
  // they say of it: locked true or false, or null (they do not say). now: the name of today that Canvas gave for another one.
  const viewsOf = modules => {
    const shown = new Map();
    for (const it of itemsOf(modules, 'Page')) {
      const url = String(it.page_url || ''), said = [it.content_details?.locked_for_user ?? null, ...(shown.has(url) ? [shown.get(url).locked] : [])];
      shown.set(url, {title: it.title, locked: said.includes(true) ? true : said.includes(null) ? null : false});
    }
    return {
      pages: pagesToView(modules),
      files: new Set(itemsOf(modules, 'File').filter(toView).map(it => String(it.content_id || ''))),
      shown,
      now: new Map()
    };
  };
  function createClient({
    origin = (globalThis.ReserveSite.origin()),
    fetchImpl = root.fetch.bind(root),
    timeout = 15000,
    retryDelays = throttleRetries,
    wait = waitForRetry,
    requestLimit = 1200,
    onAnswer = () => {}
  } = {}) {
    if (!globalThis.ReserveSite.supported(origin)) throw new CanvasError('Use your school’s HTTPS Canvas site.', 'origin');
    const base = new URL(origin),requestCeiling=Math.min(1200,Number.isSafeInteger(requestLimit)&&requestLimit>0?requestLimit:1200);let requestCount=0,requestEpoch=Date.now();
    // One ceiling covers API reads and authorized document downloads, including retries.
    function reserveRead(){
      if(Date.now()-requestEpoch>=300000){requestCount=0;requestEpoch=Date.now();}
      if(requestCount>=requestCeiling)throw new CanvasError('Canvas source request limit reached. Wait a few minutes, then gather again.','limit');
      requestCount++;
    }
    const allowed = [
      /^\/api\/v1\/users\/self\/profile\/?$/,
      /^\/api\/v1\/users\/self\/(?:course_nicknames|groups)\/?$/,
      /^\/api\/v1\/courses\/?$/,
      /^\/api\/v1\/courses\/\d+\/?$/,
      /^\/api\/v1\/courses\/\d+\/assignments(?:\/\d+)?\/?$/,
      /^\/api\/v1\/courses\/\d+\/assignment_groups\/?$/,
      /^\/api\/v1\/courses\/\d+\/grading_periods\/?$/,
      /^\/api\/v1\/courses\/\d+\/peer_reviews\/?$/,
      /^\/api\/v1\/courses\/\d+\/quizzes\/?$/,
      /^\/api\/v1\/courses\/\d+\/late_policy\/?$/,
      /^\/api\/v1\/courses\/\d+\/folders\/?$/,
      /^\/api\/v1\/courses\/\d+\/assignments\/\d+\/submissions\/self\/?$/,
      /^\/api\/v1\/courses\/\d+\/students\/submissions\/?$/,
      /^\/api\/v1\/courses\/\d+\/modules(?:\/\d+)?\/?$/,
      /^\/api\/v1\/courses\/\d+\/modules\/\d+\/items\/?$/,
      /^\/api\/v1\/courses\/\d+\/module_item_sequence\/?$/,
      /^\/api\/v1\/courses\/\d+\/pages\/?$/,
      /^\/api\/v1\/courses\/\d+\/pages\/[^/]+(?:\/revisions\/latest)?\/?$/,
      /^\/api\/v1\/courses\/\d+\/front_page\/?$/,
      /^\/api\/v1\/courses\/\d+\/files(?:\/\d+)?\/?$/,
      /^\/api\/v1\/courses\/\d+\/tabs\/?$/,
      /^\/api\/v1\/courses\/\d+\/discussion_topics(?:\/\d+(?:\/view)?)?\/?$/,
      /^\/api\/v1\/announcements\/?$/,
      /^\/api\/v1\/calendar_events\/?$/,
      /^\/api\/v1\/conversations\/?$/,
      /^\/api\/v1\/conversations\/\d+\/?$/,
    ];
    function unsafeRawPath(value) {
      const text=String(value == null ? '' : value);
      return /%2f|%5c|%2e/i.test(text) || /\\/.test(text) || /(?:^|\/)\.{1,2}(?:\/|\?|#|$)/.test(text);
    }
    function urlFor(path) {
      if (unsafeRawPath(path)) throw new CanvasError('Unsupported Canvas endpoint path.', 'endpoint');
      const url = new URL(path, base);
      if (url.origin !== base.origin) throw new CanvasError('Canvas returned a page outside the allowed origin.', 'origin');
      if (!allowed.some(pattern=>pattern.test(url.pathname)) || url.username || url.password) throw new CanvasError('Unsupported Canvas endpoint path.', 'endpoint');
      if(/^\/api\/v1\/conversations\/\d+\/?$/.test(url.pathname)&&(url.searchParams.getAll('auto_mark_as_read').length!==1||url.searchParams.get('auto_mark_as_read')!=='false'))
        throw new CanvasError('Message previews must preserve read status.', 'endpoint');
      return url;
    }
    // Canvas also answers 401 to a signed-in student for one thing they may not read (a tab the teacher hid, a closed Inbox):
    // only Canvas's own refusal, with a profile that still answers, is read that way. The wording is translated, so the profile decides.
    let sessionSeen=0;
    async function signedOut(url,response,signal) {
      if (url.pathname === '/api/v1/users/self/profile') return true;
      let said=''; try { said=String(await response.text?.()).slice(0,2000); } catch {}
      if (/unauthenticated|authorization required/i.test(said) || !/"(?:errors|message)"\s*:/.test(said)) return true;
      if (Date.now()-sessionSeen < 30000) return false;
      reserveRead();
      try {
        const check=await fetchImpl(new URL('/api/v1/users/self/profile',base).href,{
          method:'GET',
          credentials:'same-origin',
          cache:'no-store',
          headers:{Accept:'application/json+canvas-string-ids'},
          signal,
          redirect:'error'
        });
        if (check?.status !== 200) return true;
        sessionSeen=Date.now(); return false;
      } catch { return true; }
    }
    async function throttled(response) {
      if (response.status === 429) return true;
      if (response.status !== 403) return false;
      const remaining = response.headers.get('x-rate-limit-remaining');
      if (remaining != null && remaining !== '' && Number(remaining) <= 0) return true;
      try { return /rate limit exceeded/i.test(String(await response.text?.()).slice(0, 2000)); } catch { return false; }
    }
    function retryAfter(response) {
      const seconds = Number(response.headers.get('retry-after'));
      return Number.isFinite(seconds) && seconds > 0 ? Math.min(seconds * 1000, 10000) : null;
    }
    const availability=new Map();
    function sourceErrors(){return [...availability.values()].map(e=>({...e}));}
    function recordFailure(path,error){
      try{
        const u=new URL(path,base),
          m=u.pathname.match(/^\/api\/v1\/courses\/(\d+)(?:\/([^/]+))?/),
          cid=m?.[1]||/^course_(\d+)$/.exec(u.searchParams.get('context_codes[]')||'')?.[1],
          source=m?.[2]||(u.pathname.split('/').at(-1)||'Canvas');
        if(u.origin!==base.origin)return;
        availability.set(u.pathname,{...(cid?{courseId:cid}:{}),source,code:String(error.code||''),message:String(error.message||'Source unavailable').slice(0,200)});
        if(availability.size>80)availability.delete(availability.keys().next().value);
      }catch{}
    }
    async function request(path, options = {}) {
      for (let retry = 0; ; retry++) {
        try { return await attempt(path, options); } catch (error) {
          if (error?.code !== 'rate' || retry >= retryDelays.length){
            if(!/^(?:auth|account|cancelled)$/.test(error?.code||''))recordFailure(path,error);else if(/^(?:auth|account)$/.test(error?.code||''))sourceCache.clear();
            throw error;
          }
          await wait(error.retryAfter ?? retryDelays[retry], options.signal);
          if (options.signal?.aborted) throw new CanvasError('Refresh cancelled.', 'cancelled');
        }
      }
    }
    async function attempt(path, {signal} = {}) {
      if (signal?.aborted) throw new CanvasError('Refresh cancelled.', 'cancelled');
      const url = urlFor(path), controller = new AbortController();
      const abort = () => controller.abort();
      if (signal?.aborted) controller.abort();
      signal?.addEventListener('abort', abort, {once:true});
      const timer = setTimeout(abort, timeout);
      try {
        const fetchOptions = {method:'GET', credentials:'same-origin', headers:{Accept:'application/json+canvas-string-ids'}, signal:controller.signal, redirect:'error'};
        if (url.pathname === '/api/v1/users/self/profile') {
          fetchOptions.cache = 'no-store';
          fetchOptions.priority = 'high';
        }
        reserveRead();const response = await fetchImpl(url.href, fetchOptions);
        if (response?.redirected || response?.type === 'opaqueredirect') throw new CanvasError('Canvas redirected this read request unexpectedly.', 'redirect');
        if (signal?.aborted) throw new CanvasError('Refresh cancelled.', 'cancelled');
        if (response.status === 401) {
          if (await signedOut(url,response,controller.signal)) throw signedOutError('Sign in to Canvas, then refresh Canvas Harness.');
          throw new CanvasError('Canvas did not allow this course to be read.', '403');
        }
        if (await throttled(response)) throw Object.assign(new CanvasError('Canvas is receiving too many requests. Wait a minute, then refresh.', 'rate'), {retryAfter: retryAfter(response)});
        if (!response.ok)
          throw new CanvasError(response.status === 403 ? 'Canvas did not allow this course to be read.' : `Canvas could not load this information (${response.status}).`, String(response.status));
        if (!(response.headers.get('content-type') || '').includes('json')) throw signedOutError('Your Canvas session needs attention. Open Canvas and sign in again.');
        let data;
        // (parsed here: in Firefox response.json() answers the page's objects, and a field of ours cannot be put into one)
        try { data = JSON.parse(await response.text()); } catch (error) { if(controller.signal.aborted) throw error; throw new CanvasError('Canvas returned unreadable data. Try refreshing.', 'data'); }
        if (signal?.aborted) throw new CanvasError('Refresh cancelled.', 'cancelled');
        onAnswer();
        return {data, link:response.headers.get('link') || ''};
      } catch (error) {
        if (signal?.aborted) throw new CanvasError('Refresh cancelled.', 'cancelled');
        if (error instanceof CanvasError || error?.code==='canvas-page-unavailable') throw error;
        if (controller.signal.aborted) throw new CanvasError('Canvas took too long to respond. Refresh to try again.', 'timeout');
        throw new CanvasError('Could not connect to Canvas. Check your connection and sign-in, then refresh.', 'network');
      } finally { clearTimeout(timer); signal?.removeEventListener('abort', abort); }
    }
    async function list(path, options = {}) {
      let next = urlFor(path).href; const result = [], visited = new Set();
      while (next) {
        if (visited.has(next) || visited.size >= 100) throw new CanvasError('Canvas returned an incomplete set of pages. Refresh or open the course in Canvas.', 'pagination');
        visited.add(next);
        const {data,link} = await request(next, options);
        if (!Array.isArray(data)) throw new CanvasError('Canvas returned an unexpected list. Refresh to try again.', 'data');
        result.push(...data);
        const match = link.match(/<([^>]+)>\s*;\s*rel="next"/);
        next = match ? urlFor(match[1]).href : null;
      }
      return result;
    }
    const verifiedProfiles=new WeakMap(),authScopes=new WeakMap();
    async function profile(options) {
      const {data} = await request('/api/v1/users/self/profile', options);
      if (!data || data.id == null) throw signedOutError('Could not identify the signed-in Canvas account.');
      // Only the account ID and the name for the greeting are kept. Email, login and SIS IDs, the picture and the
      // private calendar feed address are dropped here, so they never reach a saved snapshot.
      const user = {id:data.id};
      for (const key of ['name','short_name']) if (typeof data[key] === 'string') user[key] = data[key];
      verifiedProfiles.set(user,{at:Date.now(),id:String(user.id)});
      return user;
    }
    // The Calendar feed's own read (calendar.js): only the address of the student's own calendar feed, for the press
    // that copies it. It is handed to that caller alone, kept in memory there, and never saved or put in a snapshot.
    async function calendarFeed(options) {
      const {data} = await request('/api/v1/users/self/profile', options);
      return typeof data?.calendar?.ics === 'string' ? data.calendar.ics : '';
    }
    function createReadScope(found,signal){
      const verified=verifiedProfiles.get(found);
      if(!verified||Date.now()-verified.at>5000)return null;
      const scope={};
      authScopes.set(scope,{found,id:verified.id,signal,at:Date.now()});
      return scope;
    }
    function endReadScope(scope){if(scope)authScopes.delete(scope);}
    function courseId(value) {
      const id=String(value == null ? '' : value);
      if (!/^\d+$/.test(id)) throw new CanvasError('Invalid Canvas course identifier.', 'endpoint');
      return id;
    }
    function expectedUser(value) {
      if (!value || value.id == null || !/^\d+$/.test(String(value.id))) throw new CanvasError('A verified Canvas account is required to load course materials.', 'auth');
      return String(value.id);
    }
    function pageSlug(value) {
      if (typeof value !== 'string') throw new CanvasError('Invalid Canvas page identifier.', 'endpoint');
      const slug=value.trim();
      if (!slug || slug.length>500 || /[\\/\u0000-\u001f\u007f]/.test(slug) || /%2f|%5c|%2e/i.test(slug) || slug==='.' || slug==='..') {
        throw new CanvasError('Invalid Canvas page identifier.', 'endpoint');
      }
      return slug;
    }
    function fatalSourceError(error) {
      return error?.code === 'auth' || error?.code === 'cancelled';
    }
    const instructionCache=new Map(),instructionPending=new Map(),assignmentBodies=new Map(),resourceCache=new Map(),resourcePending=new Map();
    // Pending reads share a cancellation scope; completed reads share only their account/data scope.
    async function cachedRead(cache,pending,key,signal,read){
      if(signal?.aborted)throw new CanvasError('Refresh cancelled.','cancelled');
      const old=cache.get(key);if(old&&Date.now()-old.at<300000)return old.value;
      const scopes=pending.get(key)||new Map();pending.set(key,scopes);if(scopes.has(signal))return scopes.get(signal);
      const op=Promise.resolve().then(read).then(value=>{
        if(signal?.aborted)throw new CanvasError('Refresh cancelled.','cancelled');
        if(pending.get(key)===scopes)cache.set(key,{at:Date.now(),value});
        return value;
      }).finally(()=>{
        scopes.delete(signal);
        if(pending.get(key)===scopes&&!scopes.size)pending.delete(key);
      });
      scopes.set(signal,op);
      return op;
    }
    // One course asked for by its own address counts as its home page viewed (courses#show); in the list of courses it does not.
    // So what is read by itself comes from there, the syllabus of every course at once and kept five minutes.
    const activeCourses='/api/v1/courses?enrollment_state=active',syllabi=activeCourses+'&include[]=syllabus_body&per_page=100';
    const courseIn=(rows,id)=>rows.find(course=>String(course?.id)===id);
    // Account-scoped instructional lists are shared by refresh and Help, never one GET per assignment.
    // A refusal (403, 404: a late policy students may not read) is kept as an empty answer; a failure that may pass (Canvas
    // busy, a timeout) answers empty this time only, so the next refresh asks again; `missed` is told.
    async function instructions(path,user,signal,single=false,missed){
      return cachedRead(
        instructionCache,
        instructionPending,
        String(user.id)+'|'+path,
        signal,
        ()=> (single?request(path,{signal}).then(r=>r.data):list(path,{signal})).catch(error=>{
        if(fatalSourceError(error)||!['403','404'].includes(String(error?.code)))throw error;
        return single?null:[];
      })).catch(error=>{
        if(fatalSourceError(error))throw error;
        missed?.();
        return single?null:[];
      });
    }
    function withQuizzes(rows,quizzes,id){
      const byId=new Map(quizzes.map(q=>[String(q.id),q])),assigned=new Set(rows.map(a=>String(a.quiz_id||'')));
      return [
        ...rows.map(a=>({...a,...(byId.has(String(a.quiz_id))?{quiz:byId.get(String(a.quiz_id))}:{})})),
        ...quizzes.filter(q=>q.published!==false&&q.workflow_state!=='deleted'&&!q.assignment_id&&!assigned.has(String(q.id))).map(q=>
          ({
            id:'quiz-'+q.id,
            course_id:id,
            name:q.title,
            description:q.description,
            html_url:q.html_url||base.origin+'/courses/'+id+'/quizzes/'+q.id,
            due_at:q.due_at,
            unlock_at:q.unlock_at,
            lock_at:q.lock_at,
            locked_for_user:q.locked_for_user,
            submission_types:['online_quiz'],
            quiz_id:q.id,
            quiz:q,
            grading_type:q.quiz_type==='survey'||q.quiz_type==='practice_quiz'?'not_graded':'points',
            points_possible:q.points_possible
          }))
      ];
    }
    async function verifyExpectedUser(id, signal, previousId, authScope) {
      if(signal?.aborted)throw new CanvasError('Refresh cancelled.','cancelled');
      const scoped=authScope&&authScopes.get(authScope);
      if(scoped&&scoped.signal===signal&&Date.now()-scoped.at<5000&&scoped.id===id&&(previousId==null||String(previousId)===id))return scoped.found;
      const found=await profile({signal});
      if (String(found.id)!==id || (previousId != null && String(found.id)!==String(previousId))) {
        instructionCache.clear();instructionPending.clear();resourceCache.clear();resourcePending.clear();assignmentBodies.clear();
        throw new CanvasError('Your Canvas account changed. Reopen Canvas Harness before loading course materials.', 'auth');
      }
      return found;
    }
    async function runLimited(tasks, limit) {
      let cursor=0,fatal=null;
      async function worker(){
        while(cursor<tasks.length&&!fatal){
          const task=tasks[cursor++];
          try{await task();}
          catch(error){if(fatalSourceError(error)){fatal=error;throw error;}throw error;}
        }
      }
      await Promise.all(Array.from({length:Math.min(limit,tasks.length)},worker));
    }
    async function loadCourseResources(value,options={}){
      const id=courseId(value),
        account=expectedUser(options.user),
        prefix=account+'|'+id+'|',
        rows=Array.isArray(options.assignments)?options.assignments:assignmentBodies.get(account+'|'+id)||[];
      const assignmentHTML=rows.filter(a=>
        a&&
          String(a.course_id??a.courseId??id)===id&&
          a.published!==false&&
          !a.locked_for_user&&
          !a.locked&&
          (!(a.due_at??a.dueAt)||Date.parse(a.due_at??a.dueAt)<Date.now()+43*86400000)).map(a=>
        String(a.description||'')),
        // (opened: the student opened Materials, which shows the home page. whole: Home's card and AI help, which cannot do
        // without the home page and the syllabus. A fuller read stands for the lesser ones too, not they for it.)
        full=prefix+JSON.stringify(assignmentHTML),
        kinds=[full,full+'|whole',full+'|quiet'],
        rank=options.opened?0:options.whole?1:2,
        key=kinds[rank];
      // Refresh must detach old pending reads too, so they cannot restore stale instructional data.
      if(options.force){
        sourceCache.clear();
        for(const cache of [resourceCache,resourcePending])for(const k of cache.keys())if(k.startsWith(prefix))cache.delete(k);
        for(const cache of [instructionCache,instructionPending])for(const k of cache.keys())
          if(k.startsWith(account+'|/api/v1/courses/'+id+'/')||k===account+'|'+syllabi)cache.delete(k);
      }
      const old=kinds.slice(0,rank+1).map(k=>resourceCache.get(k)).find(e=>e&&Date.now()-e.at<300000);
      if(old){await verifyExpectedUser(account,options.signal);const result=old.value;await verifyExpectedUser(account,options.signal);return result;}
      return cachedRead(
        resourceCache,
        resourcePending,
        key,
        options.signal,
        ()=>courseResources(id,{...options,assignmentHTML,needsPeerReviews:rows.some(a=>a.peer_reviews===true||a.peerReviews===true)}));
    }
    // The course's modules with all their items. A module whose items could not be read is told (`missed`) and kept.
    async function courseModules(id,signal,missed){
      const rows=await list(`/api/v1/courses/${id}/modules?include[]=items&include[]=content_details&per_page=100`,{signal});
      const modules=rows.map(module=>({...module,items:Array.isArray(module?.items)?module.items.slice():module?.items}));
      for(let index=0;index<modules.length;index++){
        const module=modules[index];
        const inline=Array.isArray(module?.items)?module.items:[];
        const count=Number(module?.items_count);
        const incomplete=!Array.isArray(module?.items)||(Number.isFinite(count)&&count>inline.length);
        if(!incomplete)continue;
        const moduleId=String(module?.id??'');
        if(!/^\d+$/.test(moduleId)){missed(new CanvasError('Canvas returned an invalid module identifier.','data'));continue;}
        try{
          const moduleItems=await list(`/api/v1/courses/${id}/modules/${moduleId}/items?include[]=content_details&per_page=100`,{signal});
          modules[index]={...module,items:moduleItems};
        }catch(error){
          if(fatalSourceError(error))throw error;
          missed(error);
          modules[index]={...module,items:inline};
        }
      }
      return modules;
    }
    // What a module still asks the student to view. Kept five minutes: a round of reads asks for the modules once.
    // No answer means not knowing, and then the page or file is not read either.
    const viewsKey=(id,accountId)=>accountId+'|/api/v1/courses/'+id+'/modules?views';
    const viewsLeft=(id,accountId,signal)=>
      cachedRead(instructionCache,instructionPending,viewsKey(id,accountId),signal,async()=>{
        try{return viewsOf(await courseModules(id,signal,error=>{throw error;}));}
        catch(error){if(['403','404'].includes(String(error?.code)))return viewsOf([]);throw error;}
      });
    // Whether it is left to the student: waits(left) says so. The student is told to open it, so an answer from before they may
    // have done that is not repeated: the modules are asked again when it is more than five seconds old.
    async function leftToStudent(id,accountId,signal,waits){
      const key=viewsKey(id,accountId),at=instructionCache.get(key)?.at;
      if(!await waits(await viewsLeft(id,accountId,signal)))return false;
      if(!at||Date.now()-at<5000)return true;
      instructionCache.delete(key);
      return waits(await viewsLeft(id,accountId,signal));
    }
    // The words of a page read for the student: its newest revision, which Canvas writes nowhere (wiki_pages_api#show_revision). It
    // does not look whether the page is locked either, so it is asked only for a page that a list just read shows open.
    const wordsPath=(id,url)=>`/api/v1/courses/${id}/pages/${encodeURIComponent(url)}/revisions/latest`;
    // That page as the lists show it, or null: the course's Pages list, or its modules where a course hides that list.
    function listedPage(id,slug,rows,left){
      const row=rows.find(p=>String(p?.url)===slug)||rows.find(p=>p?.page_id!=null&&String(p.page_id)===slug.replace(/^page_id:/,'')),
        url=row?String(row.url):slug,
        shown=left.shown.get(url);
      if(row)return {...row,url,open:row.published===true&&row.locked_for_user===false&&shown?.locked!==true};
      if(!shown)return null;
      const html_url=`${base.origin}/courses/${id}/pages/${encodeURIComponent(url)}`;
      return {url,title:shown.title,html_url,published:true,locked_for_user:shown.locked,open:shown.locked===false};
    }
    // Canvas finds a page by its earlier names and by other spellings too (Wiki#find_page), and the lists give only its name of
    // today. A name they do not know is looked up once, by the read that Canvas's own Previous and Next use: it finds the pages
    // of the modules the same way and writes nothing. Without an answer nothing is known of the page.
    async function findPage(id,slug,rows,left,signal){
      const known=listedPage(id,slug,rows,left);
      if(known)return known;
      if(!left.now.has(slug)){
        try{
          const {data}=await request(`/api/v1/courses/${id}/module_item_sequence?asset_type=Page&asset_id=${encodeURIComponent(slug)}`,{signal});
          left.now.set(slug,data.items.map(i=>String(i.current.page_url||'')).find(Boolean)||'');
        }catch(error){if(fatalSourceError(error))throw error;}
      }
      const now=left.now.get(slug);
      return now?listedPage(id,now,rows,left):null;
    }
    async function courseResources(value,{user,signal,assignmentHTML=[],needsPeerReviews=false,opened=false,whole=false}={}) {
      const id=courseId(value), accountId=expectedUser(user);
      const initialUser=await verifyExpectedUser(accountId,signal);
      const errors=[];
      let modules=[],pages=[],files=[],frontPage=null,syllabusBody='',quizzes=[],assignmentGroups=[],latePolicy=null,folders=[],peerReviews=[];
      function record(source,error){
        errors.push({source,code:String(error?.code||''),message:String(error?.message||'Canvas could not load this source.'),...(['403','404'].includes(String(error?.code))?{hidden:true}:{})});
      }
      async function source(sourceName,fn,{ignore404=false}={}){
        try{await fn();}
        catch(error){
          if(fatalSourceError(error))throw error;
          if(ignore404&&error?.code==='404')return;
          record(sourceName,error);
        }
      }
      // Pages are read here for the student, not by them: one a module still asks them to view waits until they open it. The
      // front page comes after both lists, which say whether it is such a page. Who opens Materials sees it, so it is read as
      // opened then; otherwise as the other pages are. (Where a course hides its list of pages nothing tells which page it is:
      // only the read that counts gives it then, and that one is made for those who cannot do without it.)
      let listed=0;
      const unsure=()=>errors.some(e=>e.source==='modules'&&!e.hidden);
      const front=async()=>{
        if(++listed<2||unsure())return;
        const left=viewsOf(modules),own=pages.find(p=>p?.front_page===true),url=String(own?.url||'');
        if(left.pages.size&&(!own||left.pages.has(url)))return;
        await source('frontPage',async()=>{
          if(!opened){
            if(own){frontPage=listedPage(id,url,pages,left).open?{...own,body:(await request(wordsPath(id,url),{signal})).data?.body}:own;return;}
            if(!errors.some(e=>e.source==='pages'))return;
            if(!whole)throw new CanvasError('The home page is read when you open the course here.','view');
          }
          const result=await request(`/api/v1/courses/${id}/front_page`,{signal});
          frontPage=result.data&&typeof result.data==='object'?result.data:null;
        },{ignore404:true});
      };
      const tasks=[
        async()=>{if(needsPeerReviews)peerReviews=await instructions(`/api/v1/courses/${id}/peer_reviews?per_page=100`,user,signal);},
        async()=>{folders=await instructions(`/api/v1/courses/${id}/folders?per_page=100`,user,signal);},
        async()=>{assignmentGroups=await instructions(`/api/v1/courses/${id}/assignment_groups?per_page=100`,user,signal);},
        async()=>{const raw=await instructions(`/api/v1/courses/${id}/late_policy`,user,signal,true);latePolicy=raw&&Object.hasOwn(raw,'late_policy')?raw.late_policy:raw;},
        async()=>{quizzes=await instructions(`/api/v1/courses/${id}/quizzes?per_page=100`,user,signal);},
        ()=>source('modules',async()=>{modules=await courseModules(id,signal,error=>record('modules',error));}).then(front),
        ()=>source('pages',async()=>{pages=await list(`/api/v1/courses/${id}/pages?per_page=100`,{signal});}).then(front),
        ()=>source('files',async()=>{files=await list(`/api/v1/courses/${id}/files?per_page=100`,{signal});}),
        ()=>source('syllabus',async()=>{
          let course=opened?null:courseIn(await cachedRead(instructionCache,instructionPending,accountId+'|'+syllabi,signal,()=>list(syllabi,{signal})),id);
          if(!course){
            if(!opened&&!whole)throw new CanvasError('The syllabus is read when you open the course here.','view');
            course=(await request(`/api/v1/courses/${id}?include[]=syllabus_body`,{signal})).data;
          }
          syllabusBody=typeof course.syllabus_body==='string'?course.syllabus_body:'';
        }),
      ];
      await runLimited(tasks,3);
      const byFolder=new Map(folders.filter(f=>
        !f.locked_for_user&&!f.hidden_for_user&&!f.hidden&&!f.locked&&(f.context_id==null||String(f.context_id)===id)&&(!f.context_type||f.context_type==='Course')).map(f=>
        [String(f.id),f])),
        folderPath=value=>{
        const parts=[],seen=new Set();
        let f=byFolder.get(String(value));
        while(f&&!seen.has(String(f.id))&&parts.length<30){
          seen.add(String(f.id));
          if(f.full_name){parts.unshift(String(f.full_name));break;}
          parts.unshift(String(f.name||''));
          f=byFolder.get(String(f.parent_folder_id));
        }
        return parts.join('/');
      };
      files=files.map(f=>({...f,folderPath:folderPath(f.folder_id)}));
      // Resolve only instructional page dependencies; a page list contains titles, not bodies.
      const left=viewsOf(modules);
      let frontier=[syllabusBody,frontPage?.body,...assignmentHTML],seenPages=new Set();
      for(let depth=0;depth<3&&!unsure();depth++){
        const next=[];
        for(const html of frontier)for(const match of String(html||'').matchAll(/\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)){
          let slug;
          try{
            const u=new URL((match[1]||match[2]).replace(/&amp;/g,'&'),base);
            if(u.origin!==base.origin||u.username||u.password)continue;
            const m=u.pathname.match(/^\/courses\/(\d+)\/(?:pages|wiki)\/([^/]+)\/?$/);
            if(!m||m[1]!==id)continue;
            slug=pageSlug(decodeURIComponent(m[2]));
          }catch{continue;}
          if(seenPages.has(slug)||seenPages.size>=100)continue;seenPages.add(slug);
          const found=await findPage(id,slug,pages,left,signal);
          if(!found?.open||left.pages.has(found.url))continue;
          const body=(await instructions(wordsPath(id,found.url),user,signal,true))?.body;
          if(typeof body!=='string')continue;
          const {open,...page}=found,prior=pages.find(p=>String(p?.url)===page.url);
          if(prior)prior.body=body;else pages.push({...page,body});
          next.push(body);
        }
        frontier=next;
      }
      await verifyExpectedUser(accountId,signal,initialUser.id);
      return {
        origin:base.origin,
        accountId,
        courseId:id,
        modules,
        pages,
        files,
        frontPage,
        syllabusBody,
        quizzes,
        assignmentGroups,
        latePolicy,
        folders,
        peerReviews:peerReviews.filter(r=>String(r.assessor_id)===accountId).map(r=>
          ({asset_id:r.asset_id,asset_type:r.asset_type,assessor_id:r.assessor_id,workflow_state:r.workflow_state})),
        errors,
        fetchedAt:new Date().toISOString()
      };
    }
    // The course's Pages list, kept five minutes. A course that hides it (403, 404) has none; any other failure is told.
    const pageRows=(id,accountId,signal)=>{
      const path=`/api/v1/courses/${id}/pages?per_page=100`;
      return cachedRead(instructionCache,instructionPending,accountId+'|'+path,signal,()=>
        list(path,{signal}).catch(error=>{if(['403','404'].includes(String(error?.code)))return [];throw error;}));
    };
    // One page's words, read for the student. (unlisted: no list knows the page, so nothing says that it is open to them. whole:
    // AI help cannot do without it. Where Canvas says that no module holds the page, a read as opened ticks nothing off, and
    // Canvas looks at the lock itself: then it is left to that read, by null.)
    async function readWords(id,slug,accountId,signal,whole){
      const rows=await pageRows(id,accountId,signal);
      let page=null,loose=false;
      const waits=await leftToStudent(id,accountId,signal,async left=>{
        page=await findPage(id,slug,rows,left,signal);loose=left.now.get(slug)==='';
        return left.pages.has(page?.url);
      });
      if(waits)throw new CanvasError('Open this page once, then it can be read here.','view');
      if(!page&&whole&&loose)return null;
      if(!page)throw Object.assign(new CanvasError('Open this page in Canvas to read it.','view'),{unlisted:true});
      if(!page.open)throw new CanvasError('This page is not available to your account.','403');
      return request(wordsPath(id,page.url),{signal});
    }
    // opened: the student opened it. Otherwise it is read for them, and that must count nowhere (see pagesToView).
    async function readCoursePage(courseValue,slugValue,{user,signal,authScope,opened=false,whole=false}={}) {
      const id=courseId(courseValue), slug=pageSlug(slugValue), accountId=expectedUser(user);
      const initialUser=await verifyExpectedUser(accountId,signal,undefined,authScope);
      const words=opened?null:await readWords(id,slug,accountId,signal,whole),
        {data}=words||await request(`/api/v1/courses/${id}/pages/${encodeURIComponent(slug)}`,{signal});
      if(!data||typeof data!=='object')throw new CanvasError('Canvas returned an unexpected page.','data');
      if(data.locked_for_user||data.published===false)throw new CanvasError('This page is not available to your account.','403');
      await verifyExpectedUser(accountId,signal,initialUser.id,authScope);
      return typeof data.body==='string'?data.body:'';
    }
    async function readAssignment(courseValue,assignmentValue,{user,signal,authScope,opened=false}={}) {
      const id=courseId(courseValue),assignmentId=courseId(assignmentValue),accountId=expectedUser(user);
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      const path=`/api/v1/courses/${id}/assignments`,
        found=await request(opened?`${path}/${assignmentId}`:`${path}?assignment_ids[]=${assignmentId}&per_page=1`,{signal}).catch(error=>{
          // (the list answers 400 for an assignment that is gone or not the student's)
          throw error?.code==='400'?new CanvasError('This assignment is not available.','404'):error;
        }),
        data=Array.isArray(found.data)?found.data.find(a=>String(a?.id)===assignmentId):found.data;
      if(!data||String(data.id)!==assignmentId||data.course_id!=null&&String(data.course_id)!==id||data.locked_for_user||data.published===false)
        throw new CanvasError('This assignment is not available.','403');
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      return data;
    }
    async function readSubmissionFeedback(courseValue,assignmentValue,{user,signal}={}) {
      const id=courseId(courseValue),assignmentId=courseId(assignmentValue),accountId=expectedUser(user);
      await verifyExpectedUser(accountId,signal);
      const {data}=await request(`/api/v1/courses/${id}/assignments/${assignmentId}/submissions/self?include[]=submission_comments&include[]=rubric_assessment`,{signal});
      if(!data||
        typeof data!=='object'||
        Array.isArray(data)||
        data.user_id!=null&&String(data.user_id)!==accountId||
        data.assignment_id!=null&&String(data.assignment_id)!==assignmentId)
        throw new CanvasError('This feedback is not available to your account.','auth');
      await verifyExpectedUser(accountId,signal);
      const submission_comments=(Array.isArray(data.submission_comments)?data.submission_comments:[]).map(c=>
        ({
          comment:typeof c?.comment==='string'?c.comment:'',
          author_id:String(c?.author_id??c?.author?.id??''),
          created_at:typeof c?.created_at==='string'?c.created_at:'',
          attachment:Array.isArray(c?.attachments)&&c.attachments.length>0||!!c?.media_comment,
          ...(Array.isArray(c?.attachments)&&c.attachments.length?
            {
              attachments:c.attachments.filter(f=>
                /^\d+$/.test(String(f?.id))&&!f.locked_for_user&&!f.hidden_for_user&&!f.locked&&!f.hidden&&(f.course_id==null||String(f.course_id)===id)).map(f=>
                ({id:String(f.id),filename:String(f.display_name||f.filename||'Feedback document').slice(0,200)}))
            }:
            {})
        })),
        rubric_assessment={};
      for(const [key,row]of Object.entries(data.rubric_assessment&&typeof data.rubric_assessment==='object'&&!Array.isArray(data.rubric_assessment)?data.rubric_assessment:{}))
        if(typeof row?.comments==='string')Object.defineProperty(rubric_assessment,key,{value:{comments:row.comments},enumerable:true});
      return {submission_comments,rubric_assessment};
    }
    async function loadGradeImpact(value,{user,signal}={}) {
      const id=courseId(value),accountId=expectedUser(user);
      const initialUser=await verifyExpectedUser(accountId,signal);
      const scores=activeCourses+'&enrollment_type=student&include[]=total_scores&include[]=current_grading_period_scores&per_page=100',
        course=courseIn(await list(scores,{signal}),id);
      if(!course||typeof course!=='object'||Array.isArray(course)||String(course.id)!==id||course.access_restricted_by_date||course.workflow_state==='deleted')
        throw new CanvasError('Canvas returned incomplete course grading information.','data');
      const enrollments=Array.isArray(course.enrollments)?course.enrollments:[];
      const periods=course.multiple_grading_periods_enabled!==false||
        course.current_grading_period_id!=null||
        course.grading_period_set_id!=null||
        course.grading_periods_enabled===true||
        course.has_grading_periods===true||
        course.grading_periods_weighted===true||
        Array.isArray(course.grading_periods)&&course.grading_periods.length>0||
        enrollments.some(row=>row?.current_grading_period_id!=null||row?.grading_period_id!=null||row?.multiple_grading_periods_enabled===true);
      let groups=[],assignments=[],scope={};
      if(course.hide_final_grades===false&&!course.restrict_quantitative_data&&typeof course.apply_assignment_group_weights==='boolean'){
        if(!periods){
        groups=await list(`/api/v1/courses/${id}/assignment_groups?per_page=100`,{signal});
        assignments=await list(`/api/v1/courses/${id}/assignments?include[]=submission&per_page=100`,{signal});
        }
        // grading periods: the current period's own work, or the total Canvas shows (grade-rules.js, loaded with Grade impact)
        else if(typeof root.ReserveGradeRules?.loadPeriods==='function')({groups,assignments,...scope}=await root.ReserveGradeRules.loadPeriods({course,id,list,request,signal}));
      }
      await verifyExpectedUser(accountId,signal,initialUser.id);
      return {origin:base.origin,accountId,courseId:id,course,groups,assignments,...scope,fetchedAt:new Date().toISOString()};
    }
    // linked: the file is linked from an assignment the student can see, so "hidden in Files" does not block it.
    // opened: as for a page. These details tick nothing by themselves, but who asks for them downloads the file next.
    async function readFile(courseValue,fileValue,{user,signal,authScope,linked=false,opened=false}={}) {
      const id=courseId(courseValue),fileId=courseId(fileValue),accountId=expectedUser(user);
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      const {data}=await request(`/api/v1/courses/${id}/files/${fileId}`,{signal});
      if(!data||
        String(data.id)!==fileId||
        data.course_id!=null&&String(data.course_id)!==id||
        data.locked_for_user||
        !linked&&(data.hidden_for_user||data.hidden)||
        data.locked||
        data.published===false)
        throw new CanvasError('This file is not available.','403');
      if(!opened&&await leftToStudent(id,accountId,signal,left=>left.files.has(fileId)))throw new CanvasError('Open this file once, then it can be read here.','view');
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      return data;
    }
    // What's new (whatsnew.js): a course's newest files, ONE page only (never the whole list), as the student sees them.
    async function readRecentFiles(courseValue,{signal,limit=10}={}){
      const id=courseId(courseValue),n=Math.max(1,Math.min(30,Math.floor(Number(limit))||10));
      const {data}=await request(`/api/v1/courses/${id}/files?sort=created_at&order=desc&per_page=${n}`,{signal});
      if(!Array.isArray(data))throw new CanvasError('Canvas returned an unexpected file list.','data');
      return data.slice(0,n).filter(f=>f&&(f.course_id==null||String(f.course_id)===id));
    }
    // What's new: the student's OWN submissions in one course with their comments (no student_ids: Canvas answers for the caller only). A GET: nothing is marked read.
    async function readOwnSubmissions(courseValue,{signal}={}){
      const id=courseId(courseValue);
      const rows=await list(`/api/v1/courses/${id}/students/submissions?include[]=submission_comments&per_page=100`,{signal});
      return rows.filter(s=>s&&typeof s==='object'&&!Array.isArray(s));
    }
    function readableAgentSource(data,id,sourceId){
      return !!data&&
        typeof data==='object'&&
        !Array.isArray(data)&&
        String(data.id)===sourceId&&
        (data.course_id==null||String(data.course_id)===id)&&
        (!data.context_code||String(data.context_code)===`course_${id}`)&&
        data.published!==false&&
        data.locked!==true&&
        data.locked_for_user!==true&&
        data.hidden!==true&&
        data.hidden_for_user!==true&&
        data.user_can_see_posts!==false&&
        data.workflow_state!=='deleted'&&
        data.workflow_state!=='unpublished'&&
        data.state!=='locked';
    }
    async function readModule(courseValue,moduleValue,{user,signal,authScope}={}){
      const id=courseId(courseValue),moduleId=courseId(moduleValue),accountId=expectedUser(user);
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      const {data}=await request(`/api/v1/courses/${id}/modules/${moduleId}?include[]=items&include[]=content_details`,{signal});
      if(!readableAgentSource(data?.state==='locked'?{...data,state:undefined}:data,id,moduleId))throw new CanvasError('This module is not available.','403');
      // A visible locked module exposes availability, never its child contents.
      if(data.state==='locked'){
        await verifyExpectedUser(accountId,signal,undefined,authScope);
        return {
          id:data.id,
          course_id:id,
          name:data.name,
          state:'locked',
          unlock_at:data.unlock_at,
          prerequisite_module_ids:data.prerequisite_module_ids,
          require_sequential_progress:data.require_sequential_progress,
          metadataOnly:true,
          items:[]
        };
      }
      let items=Array.isArray(data.items)?data.items:[];
      if(!Array.isArray(data.items)||Number.isFinite(Number(data.items_count))&&Number(data.items_count)>items.length)
        items=await list(`/api/v1/courses/${id}/modules/${moduleId}/items?include[]=content_details&per_page=100`,{signal});
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      return {...data,items:items.filter(item=>item&&item.published!==false&&!item.locked_for_user&&!item.locked&&!item.hidden_for_user&&!item.hidden)};
    }
    function readableTopic(data,id,discussionId){
      if(!readableAgentSource(data?.require_initial_post===true?{...data,user_can_see_posts:true}:data,id,discussionId)||data.is_announcement===true)
        throw new CanvasError('This discussion is not available.','403');
      return data;
    }
    const discussionTopic=async(id,discussionId,signal)=>
      readableTopic((await request(`/api/v1/courses/${id}/discussion_topics/${discussionId}`,{signal})).data,id,discussionId);
    // Course search: the discussion's own words alone, from the course's list of discussions, kept five minutes: one read for them
    // all, and Canvas counts none as viewed (a topic asked for by itself is). The thread, where classmates write, is never asked
    // for. (A read of its own, so that what search has read is never handed to Help in place of the whole.)
    async function readDiscussionPrompt(courseValue,discussionValue,{user,signal,authScope}={}){
      const id=courseId(courseValue),discussionId=courseId(discussionValue),accountId=expectedUser(user);
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      const path=`/api/v1/courses/${id}/discussion_topics?per_page=100`,
        topics=await cachedRead(instructionCache,instructionPending,accountId+'|'+path,signal,()=>list(path,{signal})),
        data=readableTopic(topics.find(topic=>String(topic?.id)===discussionId),id,discussionId);
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      return data;
    }
    async function readDiscussion(courseValue,discussionValue,{user,signal,authScope}={}){
      const id=courseId(courseValue),discussionId=courseId(discussionValue),accountId=expectedUser(user);
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      const data=await discussionTopic(id,discussionId,signal);/* Post-first hides replies, not the teacher's prompt. Never request its thread. */
      if(data.user_can_see_posts===false){await verifyExpectedUser(accountId,signal,undefined,authScope);return {...data,view:[],entries:[],replies:[]};}
      const {data:thread}=await request(`/api/v1/courses/${id}/discussion_topics/${discussionId}/view`,{signal});
      if(!thread||!Array.isArray(thread.view))throw new CanvasError('Canvas returned an unexpected discussion thread.','data');
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      return {...data,view:thread.view};
    }
    async function readAnnouncement(courseValue,announcementValue,{user,signal,authScope}={}){
      const id=courseId(courseValue),announcementId=courseId(announcementValue),accountId=expectedUser(user);
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      const {data}=await request(`/api/v1/courses/${id}/discussion_topics/${announcementId}`,{signal});
      if(!readableAgentSource(data,id,announcementId)||data.is_announcement!==true)throw new CanvasError('This announcement is not available.','403');
      await verifyExpectedUser(accountId,signal,undefined,authScope);
      return data;
    }
    function availableAnnouncement(value,id) {
      if(!value||typeof value!=='object')return false;
      if(value.published===false||value.workflow_state==='deleted'||value.locked===true||value.locked_for_user===true||value.user_can_see_posts===false)return false;
      if(value.context_code&&String(value.context_code)!==`course_${id}`)return false;
      return true;
    }
    function visibleCourseTab(value) {
      if(!value||typeof value!=='object'||value.hidden===true)return false;
      const visibility=String(value.visibility||'').toLowerCase();
      return visibility!=='admins'&&visibility!=='none';
    }
    async function loadCourseUpdates(value,{user,signal}={}) {
      const id=courseId(value),accountId=expectedUser(user);
      const initialUser=await verifyExpectedUser(accountId,signal);
      const errors=[];
      let announcements=[],tabs=[];
      function record(source,error){errors.push({source,code:String(error?.code||''),message:String(error?.message||'Canvas could not load this source.')});}
      async function source(sourceName,fn){
        try{await fn();}
        catch(error){if(fatalSourceError(error))throw error;record(sourceName,error);}
      }
      await runLimited([
        ()=>source('announcements',async()=>{
          const rows=await list(`/api/v1/announcements?context_codes[]=course_${id}&active_only=true&per_page=100`,{signal});
          announcements=rows.filter(row=>availableAnnouncement(row,id));
        }),
        ()=>source('tabs',async()=>{
          const rows=await list(`/api/v1/courses/${id}/tabs?per_page=100`,{signal});
          tabs=rows.filter(visibleCourseTab);
        }),
      ],3);
      await verifyExpectedUser(accountId,signal,initialUser.id);
      return {origin:base.origin,accountId,courseId:id,announcements,tabs,errors,fetchedAt:new Date().toISOString()};
    }
    async function listInbox({user,signal}={}) {
      const accountId=expectedUser(user);
      const initialUser=await verifyExpectedUser(accountId,signal);
      const errors=[];
      let conversations=[],truncated=false;
      try{
        const {data,link}=await request('/api/v1/conversations?per_page=100',{signal});
        if(!Array.isArray(data))throw new CanvasError('Canvas returned an unexpected inbox list. Refresh to try again.','data');
        truncated=data.length>100||/<([^>]+)>\s*;\s*rel="next"/.test(link);
        conversations=data.slice(0,100);
      }catch(error){
        if(fatalSourceError(error))throw error;
        errors.push({source:'conversations',code:String(error?.code||''),message:String(error?.message||'Canvas could not load inbox summaries.')});
      }
      await verifyExpectedUser(accountId,signal,initialUser.id);
      return {origin:base.origin,accountId,conversations,errors,truncated,fetchedAt:new Date().toISOString()};
    }
    async function readConversation(value,{user,signal}={}){
      const id=courseId(value),accountId=expectedUser(user);
      const initialUser=await verifyExpectedUser(accountId,signal);
      const {data}=await request(`/api/v1/conversations/${id}?auto_mark_as_read=false`,{signal});
      if(!data||String(data.id)!==id||!Array.isArray(data.messages))throw new CanvasError('Canvas returned an unexpected conversation.', 'data');
      await verifyExpectedUser(accountId,signal,initialUser.id);
      return {origin:base.origin,accountId,conversation:data};
    }
    // What Canvas did not answer for this time keeps the state it had at the last look (`last`, the snapshot before this
    // one): the work of a course that did not load (busy, a server error, no answer), and the quizzes of one whose quiz list
    // did not come. Missing work read as no work: Deadline alerts said nothing about it, and What's new called it new once
    // it was back. A course Canvas refuses (403, 404) or no longer lists keeps nothing. Marked inside: `keptFrom` on the
    // error is the time of the look its work stands at, and `kept` says that look was less than a day ago, so the page need
    // not speak of it. The snapshot stays partial: the next visit asks again.
    function keepUnread(next,last){
      if(!last||last.origin!==next.origin||String(last.user?.id)!==String(next.user.id)||!Array.isArray(last.courses)||!Array.isArray(last.assignments))return next;
      const listed=new Set(next.courses.map(c=>String(c.id))),known=new Set(last.courses.map(c=>String(c?.id))),failed=new Set(),
        before=new Map((Array.isArray(last.errors)?last.errors:[]).map(e=>[String(e?.courseId),e]));
      for(const e of next.errors){
        const id=String(e.courseId),since=before.has(id)?before.get(id).keptFrom:known.has(id)?last.fetchedAt:'';
        if(!e.code||/^(?:403|404)$/.test(e.code)||!listed.has(id)||!since)continue;
        failed.add(id);e.keptFrom=since;if(Date.parse(next.fetchedAt)-Date.parse(since)<86400000)e.kept=true;
      }
      const quizzes=new Set(next.courses.filter(c=>c.quizzes_unread===true).map(c=>String(c.id)));
      if(!failed.size&&!quizzes.size)return next;
      const have=new Set(next.assignments.map(a=>a.course_id+':'+a.id));
      return {...next,assignments:[...next.assignments,...last.assignments.filter(a=>{
        const id=String(a?.course_id);
        return (failed.has(id)||quizzes.has(id)&&/^quiz-/.test(String(a.id)))&&!have.has(id+':'+a.id);
      })]};
    }
    // `verifiedAt`: when the caller last had Canvas confirm this account (session.js). Within 5 seconds of that, the
    // load trusts it instead of asking again, at its start and at its end; a longer load checks again before it returns.
    async function loadSnapshot({signal,onProgress = () => {},user:knownUser,verifiedAt = 0,last = null} = {}) {
      const trusted = () => !!knownUser && /^\d+$/.test(String(knownUser.id ?? '')) && Date.now() - verifiedAt < 5000;
      const user = trusted() ? knownUser : await profile({signal});
      if (knownUser && String(knownUser.id) !== String(user.id)) throw new CanvasError('Your Canvas account changed. Reopen Canvas Harness to load the new account.', 'auth');
      // include[]=term adds each course's term name, so "Default Term" (school resources such as a name-pronunciation tool) is known by name
      // as well as by enrollment_term_id (ReserveCore.nonAcademicCourseIds). Still one GET.
      // A course that is not open yet comes back as its id and access_restricted_by_date; nothing in it can be read.
      const courses = (await list('/api/v1/courses?enrollment_state=active&enrollment_type=student&include[]=total_scores&include[]=current_grading_period_scores&include[]=term&per_page=100', {signal})).filter(c=>
        c?.access_restricted_by_date!==true);
      const [nicknames,myGroups]=await Promise.all([instructions('/api/v1/users/self/course_nicknames?per_page=100',user,signal),instructions('/api/v1/users/self/groups?per_page=100',user,signal)]);
      for(const c of courses){
        const n=nicknames.find(n=>String(n.course_id)===String(c.id));
        if(n)c.nickname=String(n.nickname||n.name||'');
        c.myGroups=myGroups.filter(g=>String(g.course_id)===String(c.id)).map(g=>
          ({id:String(g.id),name:String(g.name||''),groupCategoryId:g.group_category_id==null?null:String(g.group_category_id)}));
      }
      const errors = [], assignments = []; let cursor=0, completed=0, fatal=null;
      async function worker() {
        while (cursor < courses.length && !fatal) {
          if(signal?.aborted) throw new CanvasError('Refresh cancelled.', 'cancelled');
          const course = courses[cursor++];
          if (!/^\d+$/.test(String(course.id))) { errors.push({courseId:String(course.id),courseName:course.name,message:'Canvas returned an invalid course identifier.'}); continue; }
          try {
            const rows = await list(`/api/v1/courses/${course.id}/assignments?include[]=submission&include[]=checkpoints&include[]=sub_assignment_submissions&per_page=100`, {signal});
            assignmentBodies.set(String(user.id)+'|'+String(course.id),rows);
            // (a quiz list that did not come is marked: its quizzes are not gone)
            const quizzes=await instructions(`/api/v1/courses/${course.id}/quizzes?per_page=100`,user,signal,false,()=>{course.quizzes_unread=true;});
            const groups=await instructions(`/api/v1/courses/${course.id}/assignment_groups?per_page=100`,user,signal),policy=await instructions(`/api/v1/courses/${course.id}/late_policy`,user,signal,true);
            course.late_policy=policy&&Object.hasOwn(policy,'late_policy')?policy.late_policy:policy;
            for (const row of withQuizzes(rows,quizzes,course.id).map(a=>({...a,assignment_group:groups.find(g=>String(g.id)===String(a.assignment_group_id))})))
              if (row.published !== false && row.workflow_state !== 'deleted') assignments.push({...row,course_id:course.id});
          } catch(error) {
            if (error.code === 'auth' || error.code === 'cancelled') {fatal=error;throw error;}
            errors.push({courseId:String(course.id),courseName:String(course.name || 'Course'),code:String(error?.code||''),message:error.message});
          }
          if(!fatal && !signal?.aborted) onProgress({completed:++completed,total:courses.length,courseName:course.name});
        }
      }
      await Promise.all(Array.from({length:Math.min(3,courses.length)},worker));
      const finalUser = trusted() ? knownUser : await profile({signal});
      if(String(finalUser.id)!==String(user.id)){
        instructionCache.clear();
        instructionPending.clear();
        resourceCache.clear();
        resourcePending.clear();
        assignmentBodies.clear();
        throw new CanvasError('Your Canvas account changed during refresh. Reopen Canvas Harness.', 'auth');
      }
      return keepUnread({origin:base.origin,user,courses,assignments,errors,partial:errors.length>0,fetchedAt:new Date().toISOString()},last);
    }
    // Completed source reads share their account scope across Help and agent tasks.
    const sourceCache=new Map();
    async function sourceRead(kind,cid,id,options,read){
      const account=expectedUser(options.user),
        revision=/^assignment/.test(kind)?assignmentBodies.get(account+'|'+cid)?.find(a=>String(a.id)===String(id)):null,
        key=JSON.stringify([account,kind,String(cid),String(id),revision?.updated_at||'',revision?.description||'']),
        old=sourceCache.get(key);
      if(old&&Date.now()-old.at<300000){await verifyExpectedUser(account,options.signal,undefined,options.authScope);return old.value;}
      const value=await read();
      sourceCache.set(key,{at:Date.now(),value});
      if(sourceCache.size>512)sourceCache.delete(sourceCache.keys().next().value);
      return value;
    }
    const shared=(kind,read)=>(cid,id,options={})=>sourceRead(options.opened?kind+' opened':kind,cid,id,options,()=>read(cid,id,options));
    return {
      origin:base.origin,
      reserveRead,
      createReadScope,
      endReadScope,
      sourceErrors,
      invalidateSources:()=>sourceCache.clear(),
      list,
      profile,
      calendarFeed,
      loadSnapshot,
      loadCourseResources,
      readCoursePage:shared('page',readCoursePage),
      readAssignment:shared('assignment',readAssignment),
      readSubmissionFeedback,
      loadGradeImpact,
      readFile:shared('file',readFile),
      readRecentFiles,
      readOwnSubmissions,
      readModule:shared('module',readModule),
      readDiscussion:shared('discussion',readDiscussion),
      readDiscussionPrompt:shared('prompt',readDiscussionPrompt),
      readAnnouncement:shared('announcement',readAnnouncement),
      loadCourseUpdates,
      listInbox,
      readConversation
    };
  }
  const api = { CanvasError, createClient, pagesToView };
  root.ReserveAPI = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(globalThis);
