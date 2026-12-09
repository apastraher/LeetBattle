import java.util.*; public class Main { 
static long[] mobile(Scanner s,long a,long b,long c,long d){boolean ok=true;
  if(a==0){long[] l=mobile(s,s.nextLong(),s.nextLong(),s.nextLong(),s.nextLong());a=l[0];ok&=l[1]==1;}
  if(c==0){long[] r=mobile(s,s.nextLong(),s.nextLong(),s.nextLong(),s.nextLong());c=r[0];ok&=r[1]==1;}
  return new long[]{a+c,ok&&a*b==c*d?1:0};}
static boolean vampire(char[] digits,int pos,long n,int half){
  if(pos==digits.length){if(digits[0]=='0'||digits[half]=='0')return false;long a=0,b=0;
    for(int i=0;i<half;i++){a=a*10+digits[i]-'0';b=b*10+digits[half+i]-'0';}
    return a*b==n&&!(a%10==0&&b%10==0);}
  boolean[] used=new boolean[10];for(int i=pos;i<digits.length;i++){int d=digits[i]-'0';if(used[d])continue;used[d]=true;
    char tmp=digits[pos];digits[pos]=digits[i];digits[i]=tmp;
    boolean ok=vampire(digits,pos+1,n,half);tmp=digits[pos];digits[pos]=digits[i];digits[i]=tmp;if(ok)return true;}return false;}

    public static void main(String[] args){Scanner s=new Scanner(System.in);s.useLocale(Locale.US);
    StringBuilder out=new StringBuilder();while(s.hasNextInt()){int n=s.nextInt(),v=s.nextInt();if(n==0&&v==0)break;
    long[] dist=new long[n],red=new long[n],green=new long[n];long total=0;
    for(int i=0;i<n;i++){total+=s.nextLong();dist[i]=total;red[i]=s.nextLong();green[i]=s.nextLong();}
    long answer=-1,cycle=red[n-1]+green[n-1];
    if(green[n-1]>0&&cycle>0){long lower=(total+v-1)/v,upper=total*10;
      for(long k=0;k*cycle<=upper;k++)candidate:for(long t:new long[]{k*cycle+red[n-1],(k+1)*cycle}){
        if(t<lower||t>upper||answer>=0&&t>=answer)continue;
        for(int i=0;i<n;i++){long period=red[i]+green[i];if(green[i]==0)continue candidate;
          long phase=(t*dist[i])%(period*total);
          if(phase<red[i]*total&&phase*100>total)continue candidate;}
        answer=t;}
    }out.append(answer<0?"IMPOSIBLE":Long.toString(answer)).append('\n');}System.out.print(out);}}