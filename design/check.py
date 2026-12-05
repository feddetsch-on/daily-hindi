import subprocess,sys
for k in 'ab':
    h=open(f'variante-{k}.html').read().replace('</body>','<script>window.onload=()=>{let o=[];document.querySelectorAll(".phone").forEach(p=>{let b=p.querySelector(".scr-body");o.push(p.id+":"+(b.scrollHeight-b.clientHeight));});document.body.insertAdjacentHTML("beforeend","<pre id=res>"+o.join(" ")+"</pre>")}</script></body>')
    open('/tmp/t.html','w').write(h)
    r=subprocess.run(['google-chrome','--headless=new','--no-sandbox','--dump-dom','--virtual-time-budget=3000','file:///tmp/t.html'],capture_output=True,text=True).stdout
    print(k,r.split('<pre id="res">')[1].split('</pre>')[0])
