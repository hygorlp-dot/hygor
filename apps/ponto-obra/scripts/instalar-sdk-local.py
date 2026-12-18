#!/usr/bin/env python3
import os, pathlib, subprocess

root=pathlib.Path('/home/hygor/marcell-android-local')
env={**os.environ,'JAVA_HOME':'/usr/lib/jvm/java-21-openjdk-amd64','ANDROID_HOME':str(root/'sdk')}
env['PATH']=env['JAVA_HOME']+'/bin:'+env['PATH']
sdkmanager=str(root/'sdk/cmdline-tools/latest/bin/sdkmanager')
log=root/'sdk-instalacao.log'
with log.open('w') as output:
    subprocess.run([sdkmanager,'--sdk_root='+env['ANDROID_HOME'],'--licenses'],env=env,input='y\n'*100,text=True,stdout=output,stderr=subprocess.STDOUT,check=True)
    subprocess.run([sdkmanager,'--sdk_root='+env['ANDROID_HOME'],'platform-tools','platforms;android-36','build-tools;36.0.0','ndk;27.1.12297006','cmake;3.22.1'],env=env,input='y\n'*100,text=True,stdout=output,stderr=subprocess.STDOUT,check=True)
print('SDK, NDK e CMake locais instalados. Log: '+str(log),flush=True)
