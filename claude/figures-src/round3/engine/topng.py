import sys,re,glob,cairosvg,os
css=open('/home/claude/lumen-drogulus/forge/css/figures.css').read()
V={'--plate':'#111316','--skin':'#8C929B','--skin-far':'#50555D','--shorts':'#31353B','--shorts-far':'#25282D','--iron':'#1C1F23','--steel':'#8A9099','--steel-dim':'#3A3F46','--acc':'#F5A524','--rule':'#23262B','--border':'#2B2F35','--border-light':'#3A3F46','--text-faint':'#4B5058','--font-mono':'monospace'}
extra=sys.argv[3] if len(sys.argv)>3 else None
if extra: css+=open(extra).read()
for k,v in sorted(V.items(),key=lambda x:-len(x[0])): css=css.replace('var(%s)'%k,v)
for f in sorted(glob.glob(sys.argv[1]+'/*.svg')):
    s=open(f).read()
    s=s.replace('class="ffig"','class="ffig"',1)
    s=re.sub(r'(<svg[^>]*>)',lambda m:m.group(1)+'<style>'+css+'</style><rect width="300" height="300" fill="#111316"/>',s,1)
    cairosvg.svg2png(bytestring=s.encode(),write_to=f[:-4]+'.png',output_width=int(sys.argv[2]),output_height=int(sys.argv[2]))
