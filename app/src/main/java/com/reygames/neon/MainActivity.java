package com.reygames.neon;
import android.app.Activity;
import android.os.Bundle;
import android.webkit.WebView;
import android.webkit.WebSettings;
import android.webkit.JavascriptInterface;
import android.content.SharedPreferences;
import java.util.ArrayList;
public class MainActivity extends Activity {
    static MainActivity lastActivity;
    static float ballX=400, ballY=500, ballVX=4.5f, ballVY=-5.0f;
    static float paddleX=400;
    static ArrayList<float[]> bricks = new ArrayList<>();
    static ArrayList<Integer> brickColor = new ArrayList<>();
    static ArrayList<Boolean> brickAlive = new ArrayList<>();
    static int score=0, lives=3;
    static void init_bricks(){
        bricks.clear(); brickColor.clear(); brickAlive.clear();
        score=0; lives=3; ballX=400; ballY=500; ballVY=-5;
        for(int row=0; row<5; row++){
            for(int col=0; col<10; col++){
                bricks.add(new float[]{30+col*74, 80+row*28, 68, 20});
                brickColor.add(row);
                brickAlive.add(true);
            }
        }
    }
    static void step(float px, float dt){
        paddleX=px;
        ballX+=ballVX*dt*60; ballY+=ballVY*dt*60;
        if(ballX<10 || ballX>790) ballVX*=-1;
        if(ballY<10) ballVY*=-1;
        if(ballY>640){ lives--; ballX=400; ballY=500; ballVY=-5; }
        if(ballY+8>580 && ballY<596 && ballX>paddleX-55 && ballX<paddleX+55){
            float hit=(ballX-paddleX)/55.0f; ballVX=hit*6.0f; ballVY=-Math.abs(ballVY);
        }
        for(int i=0;i<bricks.size();i++){
            if(!brickAlive.get(i)) continue;
            float[] b=bricks.get(i);
            if(ballX>b[0] && ballX<b[0]+b[2] && ballY>b[1] && ballY<b[1]+b[3]){
                brickAlive.set(i,false); ballVY*=-1; score+=100; break;
            }
        }
    }
    @Override protected void onCreate(Bundle b){
        super.onCreate(b);
        lastActivity = this;
        WebView wv = new WebView(this);
        WebSettings s = wv.getSettings();
        s.setJavaScriptEnabled(true);
        wv.addJavascriptInterface(new GameBridge(), "Game");
        wv.loadUrl("file:///android_asset/www/index.html");
        setContentView(wv);
    }
    public static class GameBridge {
        @JavascriptInterface public void saveHigh(int v){ MainActivity.lastActivity.getSharedPreferences("neon", MODE_PRIVATE).edit().putInt("high", v).apply(); }
        @JavascriptInterface public int getHigh(){ return MainActivity.lastActivity.getSharedPreferences("neon", MODE_PRIVATE).getInt("high", 0); }
        @JavascriptInterface public void init_bricks(){ MainActivity.init_bricks(); }
        @JavascriptInterface public void step(float x, float dt){ MainActivity.step(x, dt); }
        @JavascriptInterface public float getBallX(){ return ballX; }
        @JavascriptInterface public float getBallY(){ return ballY; }
        @JavascriptInterface public float getPaddleX(){ return paddleX; }
        @JavascriptInterface public int getScore(){ return score; }
        @JavascriptInterface public int getLives(){ return lives; }
        @JavascriptInterface public int getBrickCount(){ return bricks.size(); }
        @JavascriptInterface public int getBrickAlive(int i){ return brickAlive.get(i)?1:0; }
        @JavascriptInterface public float getBrickX(int i){ return bricks.get(i)[0]; }
        @JavascriptInterface public float getBrickY(int i){ return bricks.get(i)[1]; }
        @JavascriptInterface public int getBrickColor(int i){ return brickColor.get(i); }
    }
}
