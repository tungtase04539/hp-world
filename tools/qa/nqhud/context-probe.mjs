// NQHUD2: serializable browser probe shared by the packaged door walk and Node regression.
export function doorPromptState(){
  const visible=node=>!!node&&!node.hidden&&!node.classList.contains('hidden')&&getComputedStyle(node).display!=='none'&&getComputedStyle(node).visibility!=='hidden'&&node.getBoundingClientRect().width>0;
  const calm=document.querySelector('[data-nq-context]'),legacy=document.getElementById('prompt'),touch=document.getElementById('ctxBtn');
  const prompt=visible(calm)?calm:legacy,button=visible(calm)?calm:touch;
  return {prompt:prompt?.textContent?.trim(),promptVisible:visible(prompt),touchLabel:button===calm?button.textContent.trim():button?.dataset.label??button?.title,touchVisible:visible(button),contextSelector:button===calm?'[data-nq-context]':'#ctxBtn'};
}
