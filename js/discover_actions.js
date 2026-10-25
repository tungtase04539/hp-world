// Consume first-visit state only after delivering the notification.
export function greetNearby({s,distance,greeted,enabled,now,lastToast,send,save}) {
 if(distance>60||greeted.has(s.id)||!enabled||now-lastToast<180000)return;
 send();greeted.add(s.id);save(now);
}
export function openJobExperience(doc,unavailable) {
 const button=doc.getElementById('btnQuest3');
 if(button)button.click();else unavailable();
}
