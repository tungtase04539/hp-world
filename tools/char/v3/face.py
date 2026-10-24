"""Regional MPFB settings: retain an Asian base and restrained adult proportions."""
def configure(classes):
    for cid in ('N1_Nam','N1_Nu'):
        c=classes[cid]; female=c['sex']=='f'
        c['race']=dict(asian=1.0,caucasian=0.0,african=0.0)
        c['macro']['age']=.46 if female else .48
        c['targets'].update({
            'head-fat-decr':.14,'head-scale-vert-decr':.08,'head-scale-horiz-decr':.06,
            'head-oval':.45,'head-invertedtriangular':.12,'forehead-scale-vert-decr':.18,
            'nose-greek-incr':.04,'nose-trans-forward':.05,'nose-scale-horiz-decr':.12,
            'nose-point-width-decr':.23,'nose-flaring-decr':.23,'nose-nostrils-width-decr':.2,
            'chin-height-incr':0,'chin-prominent-incr':.08,'chin-bones-incr':.06,
            'chin-width-decr':.25 if female else .12,'chin-triangle':.12 if female else 0,
            'mouth-angles-up':.18,'mouth-upperlip-volume-decr':.05,'mouth-lowerlip-volume-decr':.05,
            'mouth-trans-backward':.12,'mouth-scale-depth-decr':.1,
            'measure-neck-height-incr':.18,'forehead-trans-backward':.06,
        })
        for side in ('l','r'):
            c['targets'].update({f'{side}-eye-scale-incr':.28 if female else .19,
                f'{side}-eye-height1-incr':.08,f'{side}-eye-height2-incr':.12,
                f'{side}-eye-epicanthus-out':.08,f'{side}-eye-eyefold-up':.15,
                f'{side}-eye-corner1-up':.12,f'{side}-eye-corner2-up':.10,
                f'{side}-cheek-volume-decr':.10,f'{side}-cheek-bones-incr':.10})
        c['skin_tint']=(1,1,1)
